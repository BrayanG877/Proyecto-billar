# MiniProyecto

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.3.9.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Azure Deployment (Container Recommended)

The recommended deployment path is an Azure Linux Web App running your built image from Azure Container Registry (ACR). Zip deploy instructions are kept for fallback.

### 1. Prerequisites
- Azure subscription
- Azure CLI installed (`az --version`). If `az` is not recognized after MSI install, add the folder (commonly `C:\Program Files (x86)\Microsoft SDKs\Azure\CLI2\wbin`) to PATH and open a new PowerShell session:

```powershell
$cliPath = 'C:\Program Files (x86)\Microsoft SDKs\Azure\CLI2\wbin'; if (Test-Path $cliPath) { $env:Path += ";$cliPath"; [Environment]::SetEnvironmentVariable('Path',[Environment]::GetEnvironmentVariable('Path','Machine') + ";$cliPath",'Machine'); az --version }
```

### 2. Required Environment Variables (App Service)
Set these in Azure App Service Configuration (never commit real secrets):

- `DB_SERVER` (e.g. `miservidorbr.database.windows.net`)
- `DB_USER` (e.g. `adminsoloverde@miservidorbr`)
- `DB_PASS` (SQL password)
- `DB_NAME` (e.g. `BasededatosBR`)
- `DB_PORT` (default `1433`)
- `ADMIN_KEY` (secret for admin registration)
- Optional: `AZURE_STORAGE_CONNECTION_STRING` (Blob Storage) and `AZURE_STORAGE_CONTAINER` (e.g. `userphotos`)

Server also accepts legacy `AZURE_SQL_*` names; prefer `DB_*` going forward.

### 3. Remote Container Build & Deploy (ACR + WebApp)
Use the PowerShell helper script `deploy-container.ps1` created in this repo. Example usage (adjust names and secrets):

```powershell
./deploy-container.ps1 `
	-ResourceGroup rg-mini-proyecto `
	-Location eastus `
	-AcrName minicrbr `
	-WebAppName mini-banco77 `
	-ImageTag mini-proyecto:v1 `
	-DbServer miservidorbr.database.windows.net `
	-DbUser adminsoloverde@miservidorbr `
	-DbPass "<SQL_PASSWORD>" `
	-DbName BasededatosBR `
	-AdminKey "<STRONG_ADMIN_KEY>"
```

The script will:
1. Validate Azure CLI login.
2. Create resource group (if missing).
3. Create ACR (if missing) and enable admin if required.
4. Run remote build (`az acr build`) using the Dockerfile (no local Docker needed).
5. Create Linux App Service Plan.
6. Create WebApp bound to the ACR image.
7. Set App Settings (DB_* and ADMIN_KEY, optional Blob vars).
8. Configure health check path `/health`.
9. Enable logging & restart.
10. Output the WebApp URL for verification.

After deployment, test endpoints:
```powershell
Invoke-RestMethod https://<WEBAPP_NAME>.azurewebsites.net/health
Invoke-RestMethod https://<WEBAPP_NAME>.azurewebsites.net/api/users
```

### 4. Updating the Image
Change code, re-run script with a new `-ImageTag` (e.g. `mini-proyecto:v2`).
WebApp will pull the updated tag on restart (App Service triggers redeploy automatically when configuration changes; you can also force a restart).

### 5. Optional Hardening / Optimization
- Switch `node:20-alpine` runtime stage to `gcr.io/distroless/nodejs20-debian12` (requires copying node_modules built on a compatible base).
- Add `express-rate-limit` for auth routes.
- Replace password auth to SQL with Azure AD / Managed Identity (remove `DB_PASS`).
- Enable Application Insights: `az monitor app-insights component create ...` then set `APPLICATIONINSIGHTS_CONNECTION_STRING`.

### 6. Troubleshooting Container Deployment
| Symptom | Cause | Action |
|---------|-------|--------|
| 404 /health | Health check misconfigured | Re-run script or `az webapp config set` with proper path |
| Startup fails / port errors | Missing `WEBSITES_PORT` or incorrect port | Ensure `WEBSITES_PORT=3000` auto-set or add manually |
| Image pull unauthorized | ACR auth not granted | `az webapp config container set` with `--registry-username/--password` (when admin enabled) |
| `az acr build` fails | Dockerfile syntax or npm failure | Run local `npm ci && npm run build` to validate first |
| Blank page | Angular dist not copied | Verify Docker build stage produced `dist/mini-proyecto` |
| SQL login error | Invalid DB_USER (include @server) | Provide full user then server removes suffix automatically |

### 7. Rollback (Container)
Retain previous image tag (`v1`). To rollback:
```powershell
az webapp config container set -g <RG> -n <WEBAPP_NAME> --docker-custom-image-name <ACR_LOGIN_SERVER>/mini-proyecto:v1
az webapp restart -g <RG> -n <WEBAPP_NAME>
```

---

### Legacy Zip Deploy (Fallback)
Use only if container approach is not possible.

> See container section above for required variables.

### Build Steps (Local)

```powershell
npm install
npm run build        # Angular production build (uses fileReplacements)
npm run build:server # Compila servidor Express a dist-server
```

Artifacts needed for deployment:
- Frontend: `dist/mini-proyecto/`
- Backend: `dist-server/server.js`

### Zip Deploy (Using Azure CLI)
Create a zip including both folders plus `package.json` (recommended so Kudu can restore modules if needed):

```powershell
Compress-Archive -Path dist,dist-server,package.json,package-lock.json -DestinationPath deploy.zip
```

Deploy via Azure CLI (replace RESOURCE_GROUP / APP_NAME):

```powershell
az webapp deployment source config-zip -n <APP_NAME> -g <RG> --src deploy.zip
```

Set startup file (Linux plan):

```powershell
az webapp config set -n <APP_NAME> -g <RG> --startup-file "node dist-server/server.js"
```

### Zip Deploy Without Azure CLI (Kudu API)
1. Download publish profile from Azure Portal (Get publish profile).
2. Use script `deploy-kudu.ps1`:

```powershell
powershell -File .\deploy-kudu.ps1 -PublishUrl <defaultHostName> -UserName <profileUser> -Password <profilePassword>
```

Where `<defaultHostName>` is value like `mini-banco77-d2bccxa4d3c0egb3.eastus2-01.azurewebsites.net`.

The App Service will inject `PORT`; server uses dynamic binding (fallback 3000 locally).

### Post-Deployment Tests
Use your site base URL (from portal defaultHostName, e.g. `https://mini-banco77-d2bccxa4d3c0egb3.eastus2-01.azurewebsites.net`):

1. `GET /test-db` → `{ message: 'Conexión exitosa', result: [ { test: 1 } ] }`
2. `GET /api/users` → empty or existing users list.
3. `POST /api/register` (JSON) → user created (no `profileImageUrl`).
4. `POST /api/register` (multipart with photo) → response includes Blob URL.
5. `POST /login` → returns user object & `profileImageUrl` if set.
6. `PUT /api/users/:email/photo` → updates and returns new Blob URL.
7. `DELETE /api/users/:email/photo` → returns `profileImageUrl: null`.

### Security & Hardening (Recommended)
- Rotate `DB_PASS` after initial deployment; store secrets in Azure Key Vault, reference them via App Service settings.
- Replace simple `ADMIN_KEY` with a stronger secret and consider role management table instead of static key.
- Add rate limiting (e.g. `express-rate-limit`) for auth and register endpoints.
- Enable Application Insights for telemetry and add `/health` endpoint for probes.
- Consider managed identity for SQL (AAD auth) to remove password usage.

### Blob Storage Notes
- Container `userphotos` is auto-created (`createIfNotExists`).
- Image types allowed: PNG, JPEG, WebP; max 2MB.
- Filenames sanitized (`sanitizeForBlob`) to avoid unsafe characters.

### Local Environment File
Create `.env` (never commit):

```
DB_SERVER=miservidorbr.database.windows.net
DB_USER=adminsoloverde@miservidorbr
DB_PASS=********
DB_NAME=BasededatosBR
DB_PORT=1433
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=...;
ADMIN_KEY=ChangeThisSecret
```

### Frontend Base URL
`environment.prod.ts` sets `apiBaseUrl` to production domain; local uses `window.location.origin` fallback.

### Rollback Strategy
Keep previous deploy zip. On critical failure: redeploy last known good zip, then investigate logs (App Service Log Stream + Application Insights).
### Quick Troubleshooting Matrix
| Symptom | Causa probable | Acción |
|---------|----------------|-------|
| Página placeholder "Your web app is running" | Falta contenido dist / deploy incompleto | Verificar zip incluye `dist` y `dist-server` y redeploy |
| 500 al llamar /login | Variables DB faltantes | Revisar App Settings y reiniciar |
| 404 en /health | Startup-file incorrecto o servidor no arrancó | Ajustar startup-file y reiniciar |
| Imagen no sube | Cadena Blob incompleta | Ver `AZURE_STORAGE_CONNECTION_STRING` formato completo |
| Lentitud inicial | Warmup en App Service | Ejecutar /health tras restart para precalentar |
| Credenciales admin rechazadas | `ADMIN_KEY` cambiado | Asegurar valor en portal coincide con usado en registro |

