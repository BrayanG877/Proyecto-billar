# Deploy script for mini-proyecto — build image v9 and push to ACR, update App Service
# Usage: Open PowerShell, cd to project root, then set required variables and run this script.

param(
  [Parameter(Mandatory=$true)] [string]$acrName,
  [Parameter(Mandatory=$true)] [string]$resourceGroup,
  [Parameter(Mandatory=$true)] [string]$appServiceName,
  [Parameter(Mandatory=$true)] [string]$imageName,
  [string]$tag = "v9",
  [bool]$useLocalDocker = $false
)

function Write-Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Cyan }
function Write-ErrorAndExit($msg) { Write-Host "[ERROR] $msg" -ForegroundColor Red; exit 1 }

Write-Info "Starting deploy-v9.ps1 - image $imageName:$tag - ACR $acrName"

# Check Azure CLI
$az = Get-Command az -ErrorAction SilentlyContinue
if (-not $az) { Write-ErrorAndExit "Azure CLI 'az' not found in PATH. Install Azure CLI and login (az login)." }

# Get ACR login server
# Get ACR login server
$acr = az acr show --name $acrName --resource-group $resourceGroup --query "loginServer" -o tsv 2>&1
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit ("Failed to get ACR login server: " + $acr) }
$acrLogin = ($acr | Out-String).Trim()
Write-Info ("ACR login server: ${acrLogin}")

# Build frontend and server (npm scripts)
Write-Info "Installing dependencies and building project (this may take a while)..."
# Use npm ci to get reproducible results
npm ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "npm ci failed." }

npm run build
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "npm run build failed." }

npm run build:server
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "npm run build:server failed." }

# Build Docker image
$fullImage = "${acrLogin}/${imageName}:${tag}"
Write-Info "Building Docker image: $fullImage"
if ($useLocalDocker) {
  docker build -t $fullImage .
  if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "Docker build failed." }
} else {
  Write-Info "Skipping docker build (useLocalDocker not set)."
}

# Login to ACR and push
Write-Info "Logging into ACR: $acrName"
az acr login --name $acrName
# Build Docker image
$fullImage = "${acrLogin}/${imageName}:${tag}"
Write-Info ("Building Docker image: ${fullImage}")
if ($useLocalDocker) {
  docker build -t $fullImage .
  if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "Docker build failed." }
} else {
  az acr build -r $acrName -t "${imageName}:${tag}" .
  if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "ACR remote build failed." }
}
# Update App Service to use new image
Write-Info "Updating App Service '$appServiceName' to use image $fullImage"
az webapp config container set --resource-group $resourceGroup --name $appServiceName --docker-custom-image-name $fullImage
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "Failed to update App Service container settings." }

Write-Info "Restarting App Service '$appServiceName'"
az webapp restart --resource-group $resourceGroup --name $appServiceName
if ($LASTEXITCODE -ne 0) { Write-ErrorAndExit "Failed to restart App Service." }

Write-Info "Deployment finished. App Service should be running the new image $fullImage."
Write-Info "If your App Service uses managed identity to access ACR, ensure permissions are set."

# End of script
