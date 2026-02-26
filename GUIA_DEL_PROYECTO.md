# Guía del Proyecto: Mini Proyecto (Angular + Express + React Theme)

Esta guía resume la arquitectura, funcionalidades clave, utilidades de contexto y mejores prácticas para trabajar en el proyecto. Está escrita para un flujo full‑stack con frontend Angular, backend Express/TypeScript, base de datos Azure SQL, almacenamiento en Azure Blob y un submódulo de tema React/Tailwind.

**Arquitectura**
- **Frontend Angular**: `src/app/**` con Angular 20, rutas standalone y Tailwind para estilos.
- **Backend Express (TS)**: `src/server.ts` expone APIs REST, sirve `dist/mini-proyecto` y maneja seguridad básica, Blob y cron.
- **Base de datos**: Azure SQL mediante `mssql`. Variables `.env` tipo `DB_*`.
- **Blob Storage**: Subida/gestión de imágenes y reportes grandes.
- **Correo y Cron**: `nodemailer` + `node-cron` para reportes diarios/mensuales.
- **Tema React/Tailwind**: Submódulo en `src/tailwind-theme/` (Material Tailwind Dashboard React) usado como fuente de estilos/plantillas.
- **Subproyectos Owner/Cashier**: `mini-proyecto/mini-proyecto-owner-cashier*` contienen estructura client/server separada para flujo de propietario/cajero.

**Stack y dependencias**
- Angular (`@angular/*`), Express 5, TypeScript, Tailwind, MSSQL, Multer, Azure Blob, Bcrypt, Nodemailer, Node‑Cron.
- Scripts (`package.json`): `start`, `build`, `build:server`, `test`.

**Entornos y configuración**
- Variables esperadas en App Service o `.env` local:
  - `DB_SERVER`, `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_PORT` (1433).
  - `ADMIN_KEY` (clave para registrar admins).
  - `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER`.
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
  - `REPORT_EMAILS` (lista separada por coma).
- Puerto: `PORT` o `WEBSITES_PORT` (fallback 3000).

**Frontend Angular: Rutas y vistas**
- Rutas (`src/app/app.routes.ts`):
  - `/` Login, `/store-login` selección de tienda.
  - `/home` inicio, `/admin` panel admin.
  - `/owner` dashboard propietario; `/owner/settings` configuración.
  - `/cashier` módulo cajero; `/supervisor` módulo supervisor.
  - `/perfil` perfil usuario; `/features` features demo.
- **Guardias**: `canMatch` con `UserSessionService.getStore()` para requerir tienda en cashier/supervisor/features.
- **Estilos**: Tailwind (`src/styles.css`); archivos como `login.css` vacíos permiten que el tema Tailwind defina apariencia.

**Contexto y utilidades**
- `UserSessionService` (`src/app/user-session.service.ts`):
  - **Usuario**: `setUser`, `getUser`, `clearUser` maneja `email`, `role`, `profileImageUrl` (default si vacío).
  - **Tienda**: `setStore`, `getStore`, `clearStore` controla la tienda actual.
- **Roles**: cabeceras `x-user-role` y `x-user-email` para autorización sencilla del backend (placeholder antes de JWT).

**Backend Express: API principal**
- Salud/diagnóstico: `GET /health`, `GET /healthz`, `GET /ready`, `GET /test-db`.
- Autenticación y usuarios:
  - `POST /login` verifica credenciales con `bcrypt`.
  - `POST /api/register` soporta foto (multipart), rol y `ADMIN_KEY` para admins; imagen por defecto si no hay upload.
  - `GET /api/users` lista usuarios.
  - `PUT /api/users/:email/photo` reemplaza foto en Blob.
  - `DELETE /api/users/:email/photo` borra foto y asigna imagen por defecto.
- Cajero (mesas/sesiones/productos/ventas/incidencias):
  - `GET /api/mesas` y `GET /api/mesas-sql` lista mesas.
  - `POST /api/sesiones` abre sesión (roles: `owner|admin|cashier`).
  - `GET /api/sesiones/abierta?mesaId=...` obtiene sesión abierta de mesa.
  - `POST /api/sesiones/:id/extend` extiende sesión por minutos.
  - `POST /api/sesiones/:id/cerrar` cierra sesión y calcula total según fracción y política.
  - `GET /api/productos` y `GET /api/productos-sql` lista productos activos.
  - `POST /api/ventas` registra venta con líneas.
  - `POST /api/incidencias` registra incidencias (roles: `owner|admin|supervisor`).
- Settings (propietario):
  - `GET /api/settings` lectura persistente (tabla `Settings`).
  - `POST /api/settings` guarda fracción y política (rol `owner|admin`).
- Supervisor (media): `GET /api/supervisor/media` lista blobs por `prefix`/`type`.
- Reportes: `POST /api/reports/send` genera CSV y envía (adjunto o blob grande); cron diario 23:55 y mensual 00:10, usando `REPORT_EMAILS`.

**Flujo Cajero (Angular)**
- `CashierComponent` muestra mesas, acciones Abrir/Extender/Cerrar, y ticket de venta.
- Búsqueda/agregado de productos; cálculo de total; cobro por `efectivo|transferencia|qr` → `POST /api/ventas`.

**Tema React/Tailwind**
- Submódulo `src/tailwind-theme/` basado en Material Tailwind Dashboard React.
- Se usa como biblioteca de estilos/componentes; Angular consume clases/utilidades Tailwind definidas allí.
- Mantener sincronización con el submódulo (`.gitmodules` apunta a `material-tailwind-dashboard-react`).

**Scripts y ejecución**
- Desarrollo Angular (local):
  - `npm install`
  - `npx ng serve`
- Backend compilado:
  - `npm run build:server; node dist-server/server.js`
- Producción (contenedor): ver `deploy-container.ps1` y `Dockerfile` para build remoto ACR + Web App.
- Inicio unificado:
  - `npm start` (sirve `dist-server/server.js` y contenido estático de Angular en `dist/mini-proyecto`).

**Buenas prácticas al ejecutar tareas**
- **Ambiente**: usar `.env` local y App Settings en Azure; nunca commitear secretos.
- **Roles/headers**: enviar `x-user-role` y `x-user-email` al probar endpoints protegidos.
- **Verificación incremental**: probar endpoints específicos tras cambios (p.ej. `/health`, `/test-db`, `/api/settings`).
- **Logs**: revisar consola del server; hay middleware que loguea cada ruta.
- **Builds**: validar `npm run build` y `npm run build:server` antes de contenedores.
- **Estilos**: mantener Tailwind actualizado; evitar CSS global duplicado (apoyarse en el tema).
- **DB**: confirmar `DB_USER` sin sufijo `@server` (el código recorta si existe, pero mejor consistencia).
- **Blob**: validar `AZURE_STORAGE_CONNECTION_STRING` completo (AccountName/Key/Suffix/Protocol).
- **Correo**: probar `SMTP_*` con envíos manuales antes de cron.

**Cómo trabajaremos**
- Me quedo a la espera de tus indicaciones para:
  - Expandir el módulo de propietario/cajero (Angular o React según prefieras).
  - Documentar más APIs y flujos (p.ej. auditoría, roles avanzados, JWT).
  - Implementar mejoras (rate‑limit, Insights, Managed Identity, etc.).
  - Enseñarte buenas prácticas de React/Angular y del backend Express.
- Pídeme: “explica X” o “agrega Y” y te guiaré con pasos, código y pruebas.

**Comandos útiles (PowerShell)**
- Instalar y levantar Angular:
```powershell
npm install
npx ng serve
```
- Compilar servidor y arrancar:
```powershell
npm run build:server
node dist-server/server.js
```
- Iniciar todo (si ya existe `dist` y `dist-server`):
```powershell
npm start
```

**Siguientes pasos sugeridos**
- Confirmar si prefieres fortalecer el frontend en Angular o activar el flujo React del submódulo para ciertas vistas.
- Si quieres, puedo iniciar el server y validar endpoints ahora mismo.
