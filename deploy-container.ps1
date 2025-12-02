<#!
.SYNOPSIS
  Remote container build & deploy for mini-proyecto (Angular + Express) on Azure App Service.
.DESCRIPTION
  Builds Docker image in Azure Container Registry (ACR) using 'az acr build' (no local Docker required),
  then deploys/updates a Linux Web App with environment variables, health check, and logging enabled.
.PARAMETER ResourceGroup
  Name of the Azure resource group.
.PARAMETER Location
  Azure region (e.g. eastus, westeurope).
.PARAMETER AcrName
  Globally unique ACR name (lowercase, alphanumeric).
.PARAMETER WebAppName
  Globally unique Web App name.
.PARAMETER ImageTag
  Image tag to use (e.g. mini-proyecto:v1). Repository part can be implicit.
.PARAMETER DbServer
  Azure SQL server FQDN.
.PARAMETER DbUser
  Azure SQL admin/user (can include @server, script will trim for runtime logic).
.PARAMETER DbPass
  Azure SQL password.
.PARAMETER DbName
  Database name.
.PARAMETER DbPort
  Database port (default 1433).
.PARAMETER AdminKey
  Secret used for admin registration.
.PARAMETER BlobConnection
  (Optional) Azure Storage connection string for user photos.
.PARAMETER BlobContainer
  (Optional) Blob container name (default userphotos if omitted and BlobConnection provided).
.PARAMETER Sku
  (Optional) App Service Plan SKU (default B1).
.PARAMETER PlanName
  (Optional) App Service Plan name (default <WebAppName>-plan).
.EXAMPLE
  ./deploy-container.ps1 -ResourceGroup rg-mini -Location eastus -AcrName minicrbr -WebAppName mini-banco77 -ImageTag mini-proyecto:v1 -DbServer myserver.database.windows.net -DbUser admin@myserver -DbPass <pwd> -DbName BasededatosBR -AdminKey <secret>
#>
[CmdletBinding()] param(
  [Parameter(Mandatory)] [string]$ResourceGroup,
  [Parameter(Mandatory)] [string]$Location,
  [Parameter(Mandatory)] [string]$AcrName,
  [Parameter(Mandatory)] [string]$WebAppName,
  [Parameter(Mandatory)] [string]$ImageTag,
  [Parameter(Mandatory)] [string]$DbServer,
  [Parameter(Mandatory)] [string]$DbUser,
  [Parameter(Mandatory)] [string]$DbPass,
  [Parameter(Mandatory)] [string]$DbName,
  [int]$DbPort = 1433,
  [Parameter(Mandatory)] [string]$AdminKey,
  [string]$BlobConnection,
  [string]$BlobContainer,
  [string]$Sku = 'B1',
  [string]$PlanName
)

if (-not $PlanName) { $PlanName = "$WebAppName-plan" }
if ($BlobConnection -and -not $BlobContainer) { $BlobContainer = 'userphotos' }

Write-Host "== Checking Azure CLI availability ==" -ForegroundColor Cyan
if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
  Write-Error "Azure CLI 'az' not found in PATH. Install or fix PATH before running."; exit 1
}

Write-Host "== Validating Azure login ==" -ForegroundColor Cyan
az account show 1>$null 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "No active login. Launching 'az login'..." -ForegroundColor Yellow
  az login || (Write-Error 'Login failed.'; exit 1)
}

Write-Host "== Ensuring resource group '$ResourceGroup' ==" -ForegroundColor Cyan
$rgExists = az group exists -n $ResourceGroup | ConvertFrom-Json
if (-not $rgExists) { az group create -n $ResourceGroup -l $Location | Out-Null }

Write-Host "== Ensuring ACR '$AcrName' ==" -ForegroundColor Cyan
$acrExists = az acr show -n $AcrName 2>$null
if (-not $acrExists) {
  az acr create -n $AcrName -g $ResourceGroup -l $Location --sku Basic --admin-enabled true | Out-Null
  Write-Host "ACR created." -ForegroundColor Green
} else { Write-Host "ACR already exists." -ForegroundColor DarkGreen }

$acrLoginServer = az acr show -n $AcrName --query loginServer -o tsv

Write-Host "== Remote build (az acr build) using Dockerfile ==" -ForegroundColor Cyan
az acr build --registry $AcrName --image $ImageTag . || (Write-Error 'ACR build failed.'; exit 1)

Write-Host "== Ensuring App Service Plan '$PlanName' ==" -ForegroundColor Cyan
$plan = az appservice plan show -g $ResourceGroup -n $PlanName 2>$null
if (-not $plan) {
  az appservice plan create -g $ResourceGroup -n $PlanName --sku $Sku --is-linux | Out-Null
  Write-Host "Plan created." -ForegroundColor Green
} else { Write-Host "Plan exists." -ForegroundColor DarkGreen }

Write-Host "== Ensuring WebApp '$WebAppName' ==" -ForegroundColor Cyan
$web = az webapp show -g $ResourceGroup -n $WebAppName 2>$null
$imageRef = "$acrLoginServer/$ImageTag"
if (-not $web) {
  az webapp create -g $ResourceGroup -p $PlanName -n $WebAppName --deployment-container-image-name $imageRef | Out-Null
  Write-Host "WebApp created." -ForegroundColor Green
} else {
  Write-Host "WebApp exists; updating container image." -ForegroundColor DarkGreen
  az webapp config container set -g $ResourceGroup -n $WebAppName --docker-custom-image-name $imageRef | Out-Null
}

Write-Host "== Supplying registry credentials (admin enabled) ==" -ForegroundColor Cyan
$acrCreds = az acr credential show -n $AcrName | ConvertFrom-Json
$acrUser = $acrCreds.username
$acrPass = $acrCreds.passwords[0].value
az webapp config container set -g $ResourceGroup -n $WebAppName --docker-custom-image-name $imageRef --registry-server $acrLoginServer --registry-username $acrUser --registry-password $acrPass | Out-Null

Write-Host "== Setting App Settings ==" -ForegroundColor Cyan
$appSettings = @(
  "DB_SERVER=$DbServer",
  "DB_USER=$DbUser",
  "DB_PASS=$DbPass",
  "DB_NAME=$DbName",
  "DB_PORT=$DbPort",
  "ADMIN_KEY=$AdminKey",
  "WEBSITES_PORT=3000"
)
if ($BlobConnection) { $appSettings += "AZURE_STORAGE_CONNECTION_STRING=$BlobConnection" }
if ($BlobContainer) { $appSettings += "AZURE_STORAGE_CONTAINER=$BlobContainer" }
az webapp config appsettings set -g $ResourceGroup -n $WebAppName --settings $appSettings | Out-Null

Write-Host "== Configuring health check '/health' ==" -ForegroundColor Cyan
az webapp config set -g $ResourceGroup -n $WebAppName --generic-configurations '{"healthCheckPath":"/health"}' | Out-Null

Write-Host "== Enabling logging ==" -ForegroundColor Cyan
az webapp log config -g $ResourceGroup -n $WebAppName --application-logging filesystem --web-server-logging filesystem --docker-container-logging filesystem --level information | Out-Null

Write-Host "== Restarting WebApp ==" -ForegroundColor Cyan
az webapp restart -g $ResourceGroup -n $WebAppName | Out-Null

$defaultHost = az webapp show -g $ResourceGroup -n $WebAppName --query defaultHostName -o tsv
$healthUrl = "https://$defaultHost/health"
Write-Host "Deployment complete." -ForegroundColor Green
Write-Host "WebApp URL: https://$defaultHost" -ForegroundColor Cyan
Write-Host "Health Check: $healthUrl" -ForegroundColor Cyan
Write-Host "Test with: Invoke-RestMethod $healthUrl" -ForegroundColor Yellow
