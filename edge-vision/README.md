# Edge Vision (RTSP → detección de bolas → evidencias)

A small Python service that connects to an RTSP camera, detects billiard balls via HoughCircles, and saves snapshots and short clips around each detection. Optionally uploads evidence to Azure Blob Storage to be consumed by the Supervisor UI.

## Prerequisites
- Windows with Python 3.11+ and pip
- RTSP camera URL (e.g., `rtsp://user:pass@ip:554/stream`)
- Optional: Azure Storage connection string for uploads

## Quick start
```powershell
# From project root
cd edge-vision
$env:RTSP_URL = "rtsp://user:pass@ip:554/stream"
# Optional blob upload
$env:AZURE_STORAGE_CONNECTION_STRING = "<connection-string>"
$env:CLIPS_CONTAINER = "clips"

# Run with helper script
./run-edge-vision.ps1
```

Or run directly:
```powershell
python -m pip install -r requirements.txt
python vision.py
```

## Environment variables
- `RTSP_URL`: RTSP stream URL (required)
- `CAMERA_NAME`: logical camera name (default: `cam1`)
- `SNAPSHOT_CONTAINER`: blob container for snapshots (default: `CLIPS_CONTAINER`)
- `CLIPS_CONTAINER`: blob container for clips and, by default, snapshots (default: `clips`)
- `AZURE_STORAGE_CONNECTION_STRING`: enables uploads when present
- `UPLOAD_TO_BLOB`: set to `1` to force upload (auto set when connection string present)
- `LOCAL_OUTPUT`: local folder to save evidence (default: `edge_output`)
- `MIN_RADIUS`/`MAX_RADIUS`: ball size range (pixels)
- `DETECTION_SENS`: detection sensitivity multiplier (default: `0.85`)
- `PRE_EVENT_SECONDS`/`POST_EVENT_SECONDS`: clip padding around detections
- `FPS_FALLBACK`: used when RTSP does not report FPS (default: `25`)

## How it works
- Continuously reads frames from RTSP.
- Maintains a ring buffer of pre-event frames.
- Runs HoughCircles on blurred grayscale frames to detect ball-like circles.
- On detection:
  - Saves a snapshot with overlayed circles.
  - Starts recording a short MP4 clip including pre-event frames and some seconds after.
  - Uploads snapshot and clip to Azure Blob if configured.

## Integration with Supervisor UI
Evidence is uploaded under paths like:
- `camera-name/snapshots/YYYYMMDD_HHMMSS_uuid.jpg`
- `camera-name/clips/YYYYMMDD_HHMMSS_uuid.mp4`

The existing `/api/supervisor/media` endpoint can list these blobs with `prefix` filters like `cam1/` or `cam1/clips/`.

## Notes
- HoughCircles is simple and fast but may require tuning `MIN_RADIUS`, `MAX_RADIUS`, and `DETECTION_SENS` per camera.
- For advanced table/event semantics (break shots, fouls), consider adding ROI masks and simple tracking.
- If OpenCV fails to open RTSP, check firewall and camera stream profile. You may need to install codecs or use a different URL.
