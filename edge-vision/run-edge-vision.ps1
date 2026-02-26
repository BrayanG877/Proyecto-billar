# Requires: Python 3.11+, pip; OpenCV
param(
  [string]$RtspUrl = $env:RTSP_URL,
  [string]$CameraName = $(if ($env:CAMERA_NAME) { $env:CAMERA_NAME } else { 'cam1' }),
  [string]$AzureConn = $env:AZURE_STORAGE_CONNECTION_STRING,
  [string]$ClipsContainer = $(if ($env:CLIPS_CONTAINER) { $env:CLIPS_CONTAINER } else { 'clips' }),
  [string]$SnapshotContainer = $(if ($env:SNAPSHOT_CONTAINER) { $env:SNAPSHOT_CONTAINER } else { $env:CLIPS_CONTAINER }),
  [double]$PreEventSeconds = 2,
  [double]$PostEventSeconds = 3
)

function Write-Info($msg){ Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Write-Err($msg){ Write-Host "[ERROR] $msg" -ForegroundColor Red }

if (-not $RtspUrl) { Write-Err "Set RTSP_URL env var or pass -RtspUrl"; exit 1 }

Push-Location "${PSScriptRoot}"
Write-Info "Installing Python deps (this may take a minute)"
python -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { Write-Err "pip install failed"; Pop-Location; exit 1 }

$env:RTSP_URL = $RtspUrl
$env:CAMERA_NAME = $CameraName
if ($AzureConn) { $env:AZURE_STORAGE_CONNECTION_STRING = $AzureConn; $env:UPLOAD_TO_BLOB = '1' } else { $env:UPLOAD_TO_BLOB = '0' }
$env:CLIPS_CONTAINER = $ClipsContainer
if ($SnapshotContainer) { $env:SNAPSHOT_CONTAINER = $SnapshotContainer }
$env:PRE_EVENT_SECONDS = [string]$PreEventSeconds
$env:POST_EVENT_SECONDS = [string]$PostEventSeconds

Write-Info "Starting edge vision: $RtspUrl"
python .\vision.py
$code = $LASTEXITCODE
Pop-Location
exit $code
