import os
import time
import uuid
import math
import threading
from datetime import datetime, timedelta

import cv2
import numpy as np
from azure.storage.blob import BlobServiceClient
from dotenv import load_dotenv

load_dotenv()

RTSP_URL = os.environ.get('RTSP_URL', '')
CAMERA_NAME = os.environ.get('CAMERA_NAME', 'cam1')
SNAPSHOT_CONTAINER = os.environ.get('SNAPSHOT_CONTAINER', os.environ.get('CLIPS_CONTAINER', 'clips'))
CLIPS_CONTAINER = os.environ.get('CLIPS_CONTAINER', 'clips')
LOCAL_OUTPUT = os.environ.get('LOCAL_OUTPUT', 'edge_output')
MIN_RADIUS = int(os.environ.get('MIN_RADIUS', '8'))
MAX_RADIUS = int(os.environ.get('MAX_RADIUS', '60'))
DETECTION_SENS = float(os.environ.get('DETECTION_SENS', '0.85'))
UPLOAD_TO_BLOB = os.environ.get('UPLOAD_TO_BLOB', '1') == '1'
AZURE_STORAGE_CONNECTION_STRING = os.environ.get('AZURE_STORAGE_CONNECTION_STRING', '')
PRE_EVENT_SECONDS = float(os.environ.get('PRE_EVENT_SECONDS', '2'))
POST_EVENT_SECONDS = float(os.environ.get('POST_EVENT_SECONDS', '3'))
FPS_FALLBACK = float(os.environ.get('FPS_FALLBACK', '25'))

os.makedirs(LOCAL_OUTPUT, exist_ok=True)

blob_client = None
if UPLOAD_TO_BLOB and AZURE_STORAGE_CONNECTION_STRING:
    try:
        blob_service = BlobServiceClient.from_connection_string(AZURE_STORAGE_CONNECTION_STRING)
        blob_client = blob_service
        print('[INFO] Connected to Azure Blob Storage')
    except Exception as e:
        print('[WARN] Failed to init Blob client:', e)
        blob_client = None

class RingBuffer:
    def __init__(self, maxlen:int):
        self.maxlen = maxlen
        self.buf = []
    def append(self, frame):
        self.buf.append(frame)
        if len(self.buf) > self.maxlen:
            self.buf.pop(0)
    def dump(self):
        return list(self.buf)


def upload_blob(container:str, path:str, blob_name:str):
    if not blob_client:
        return False
    try:
        container_client = blob_client.get_container_client(container)
        try:
            container_client.create_container()
        except Exception:
            pass
        with open(path, 'rb') as f:
            container_client.upload_blob(name=blob_name, data=f, overwrite=True)
        print(f'[INFO] Uploaded {blob_name} to container {container}')
        return True
    except Exception as e:
        print('[WARN] Upload failed:', e)
        return False


def detect_balls(gray_frame):
    # Preprocess: blur to reduce noise
    blurred = cv2.GaussianBlur(gray_frame, (9, 9), 2)
    # HoughCircles for ball-like detections
    circles = cv2.HoughCircles(
        blurred,
        cv2.HOUGH_GRADIENT,
        dp=1.2,
        minDist=20,
        param1=100,
        param2=int(50 * DETECTION_SENS),
        minRadius=MIN_RADIUS,
        maxRadius=MAX_RADIUS
    )
    if circles is not None:
        return np.uint16(np.around(circles))[0, :]
    return []


def main():
    if not RTSP_URL:
        print('[ERROR] RTSP_URL not set. Export RTSP_URL and re-run.')
        return

    cap = cv2.VideoCapture(RTSP_URL)
    if not cap.isOpened():
        print('[ERROR] Cannot open RTSP stream')
        return

    fps = cap.get(cv2.CAP_PROP_FPS)
    if not fps or math.isnan(fps) or fps <= 1:
        fps = FPS_FALLBACK
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 1280)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 720)
    pre_buffer = RingBuffer(maxlen=int(PRE_EVENT_SECONDS * fps))

    last_event_time = datetime.min
    recording = False
    video_writer = None
    event_frames_remaining = 0

    print(f'[INFO] Capturing {RTSP_URL} @ {fps:.1f} FPS {width}x{height}')

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                print('[WARN] Frame grab failed; retrying in 0.5s')
                time.sleep(0.5)
                continue

            pre_buffer.append(frame.copy())
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            balls = detect_balls(gray)

            event_detected = len(balls) > 0
            now = datetime.utcnow()

            # Draw detections for local preview if needed
            preview = frame.copy()
            for x, y, r in balls:
                cv2.circle(preview, (x, y), r, (0, 255, 0), 2)

            if event_detected and (now - last_event_time) > timedelta(seconds=1):
                last_event_time = now
                # Save snapshot
                snap_id = str(uuid.uuid4())
                snap_name = f"{CAMERA_NAME}/snapshots/{now.strftime('%Y%m%d_%H%M%S')}_{snap_id}.jpg"
                local_snap = os.path.join(LOCAL_OUTPUT, snap_name.replace('/', '_'))
                os.makedirs(os.path.dirname(local_snap), exist_ok=True)
                cv2.imwrite(local_snap, preview)
                print('[INFO] Snapshot saved:', local_snap)
                upload_blob(SNAPSHOT_CONTAINER, local_snap, snap_name)

                # Start clip recording: include pre-event frames
                clip_id = str(uuid.uuid4())
                clip_name = f"{CAMERA_NAME}/clips/{now.strftime('%Y%m%d_%H%M%S')}_{clip_id}.mp4"
                local_clip = os.path.join(LOCAL_OUTPUT, clip_name.replace('/', '_'))
                os.makedirs(os.path.dirname(local_clip), exist_ok=True)
                fourcc = cv2.VideoWriter_fourcc(*'mp4v')
                video_writer = cv2.VideoWriter(local_clip, fourcc, fps, (width, height))
                # write pre-event
                for f in pre_buffer.dump():
                    video_writer.write(f)
                recording = True
                event_frames_remaining = int(POST_EVENT_SECONDS * fps)
                print('[INFO] Recording started:', local_clip)

            # If recording, write current frame and decrement remaining
            if recording and video_writer is not None:
                video_writer.write(frame)
                event_frames_remaining -= 1
                if event_frames_remaining <= 0:
                    video_writer.release()
                    print('[INFO] Recording finished')
                    # Upload clip
                    upload_blob(CLIPS_CONTAINER, local_clip, clip_name)
                    recording = False
                    video_writer = None

            # Optional: small sleep to reduce CPU if needed
            # time.sleep(0.001)

    except KeyboardInterrupt:
        print('\n[INFO] Interrupted by user')
    finally:
        if video_writer is not None:
            try:
                video_writer.release()
            except Exception:
                pass
        cap.release()
        print('[INFO] Capture stopped')

if __name__ == '__main__':
    main()
