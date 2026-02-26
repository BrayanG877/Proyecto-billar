import express from 'express';
import dotenv from 'dotenv';
dotenv.config();
process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
});
import bodyParser from 'body-parser';
import pkg from 'mssql';
const { ConnectionPool } = pkg;
import bcrypt from 'bcrypt';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import helmet from 'helmet';
import cors from 'cors';
import multer from 'multer';
import { BlobServiceClient } from '@azure/storage-blob';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Instalar tipos para bcrypt
// npm install --save-dev @types/bcrypt
const app = express();
// Azure App Service proporciona PORT; usamos fallback a WEBSITES_PORT o 3000 para entorno local.
const port = parseInt(process.env['PORT'] || process.env['WEBSITES_PORT'] || '3000', 10);
// Clave admin configurable vía variable de entorno (fallback legacy)
const adminKey = process.env['ADMIN_KEY'] || '54321';
// Demo login (para desarrollo): credenciales de prueba
const allowDemoLogin = (process.env['ALLOW_DEMO_LOGIN'] || '1') === '1';
const demoEmail = process.env['DEMO_EMAIL'] || 'demo@local.test';
const demoPass = process.env['DEMO_PASS'] || 'demo123';
const demoRole = (process.env['DEMO_ROLE'] || 'owner').toLowerCase();
// Configuración de la base de datos Azure SQL desde variables de entorno.
// Soportamos tanto prefijo AZURE_SQL_* como DB_* para flexibilidad en App Service.
const rawUser = process.env['AZURE_SQL_USER'] || process.env['DB_USER'] || '';
// Algunos paneles agregan '@servidor' al usuario; lo recortamos si aparece.
const sqlUser = rawUser.includes('@') ? rawUser.split('@')[0] : rawUser;
const sqlPassword = process.env['AZURE_SQL_PASSWORD'] || process.env['DB_PASS'] || '';
const sqlServer = process.env['AZURE_SQL_SERVER'] || process.env['DB_SERVER'] || '';
const sqlDatabase = process.env['AZURE_SQL_DATABASE'] || process.env['DB_NAME'] || '';
const sqlPort = parseInt(process.env['DB_PORT'] || '1433', 10);
if (!sqlUser || !sqlPassword || !sqlServer || !sqlDatabase) {
    console.warn('Faltan variables SQL. Esperado AZURE_SQL_* o DB_* (USER, PASS, SERVER, DATABASE).');
}
const dbConfig = {
    user: sqlUser,
    password: sqlPassword,
    server: sqlServer,
    port: sqlPort,
    database: sqlDatabase,
    options: {
        encrypt: true,
    },
};
// Crear un único pool reutilizable
const pool = new ConnectionPool(dbConfig);
(async () => {
    try {
        await pool.connect();
        console.log('Conexión a la base de datos establecida');
    }
    catch (err) {
        console.error('Error al conectar con la base de datos:', err);
    }
})();
async function getPool() {
    if (!pool.connected) {
        await pool.connect();
    }
    return pool;
}
async function query(sqlText, params) {
    const p = await getPool();
    const req = p.request();
    if (params) {
        for (const [k, v] of Object.entries(params))
            req.input(k, v);
    }
    return req.query(sqlText);
}
app.use(bodyParser.json());
app.use((req, _res, next) => {
    const role = (req.header('x-user-role') || '').trim().toLowerCase();
    const email = (req.header('x-user-email') || '').trim().toLowerCase();
    if (role)
        req.userRole = role;
    if (email)
        req.userEmail = email;
    next();
});
function requireRole(roles) {
    return (req, res, next) => {
        if (!req.userRole || !roles.includes(req.userRole)) {
            res.status(403).json({ success: false, message: 'FORBIDDEN' });
            return;
        }
        next();
    };
}
// Configurar encabezados de seguridad
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            connectSrc: ["'self'", 'http://localhost:3000', 'https://mini-banco77.azurewebsites.net', 'https://minibanco77.blob.core.windows.net'],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
            scriptSrcAttr: ["'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https://minibanco77.blob.core.windows.net'],
            frameSrc: ["'self'"],
            objectSrc: ["'none'"]
        },
    },
}));
// -------------------- Configuración Multer y Blob --------------------
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } }); // 2MB
const blobConnStr = process.env['AZURE_STORAGE_CONNECTION_STRING'];
const containerOverride = process.env['AZURE_STORAGE_CONTAINER'] || process.env['USER_PHOTOS_CONTAINER'];
let blobService = null;
let userPhotosContainerName = (containerOverride || 'userphotos').toLowerCase();
let userPhotosContainer;
// Supervisor: contenedor de clips/snapshots (puede reutilizar el mismo o distinto)
const clipsContainerName = (process.env['CLIPS_CONTAINER'] || userPhotosContainerName).toLowerCase();
let clipsContainer;
function isValidBlobConnStr(str) {
    if (!str)
        return false;
    const lower = str.toLowerCase();
    const hasAccountName = lower.includes('accountname=');
    const hasAccountKeyOrSAS = lower.includes('accountkey=') || lower.includes('sharedaccesssignature=');
    const hasProtocolOrEndpoint = lower.includes('defaultendpointsprotocol=') || lower.includes('blobendpoint=');
    const hasSuffixOrDomain = lower.includes('endpointsuffix=') || lower.includes('.blob.core.');
    return hasAccountName && hasAccountKeyOrSAS && hasProtocolOrEndpoint && hasSuffixOrDomain;
}
if (!blobConnStr) {
    console.warn('AZURE_STORAGE_CONNECTION_STRING no definida; las fotos no se subirán.');
}
else if (!isValidBlobConnStr(blobConnStr)) {
    console.warn('AZURE_STORAGE_CONNECTION_STRING parece incompleta o inválida. Proporciona la cadena completa antes de subir fotos.');
}
else {
    try {
        blobService = BlobServiceClient.fromConnectionString(blobConnStr);
        userPhotosContainer = blobService.getContainerClient(userPhotosContainerName);
        userPhotosContainer.createIfNotExists()
            .then(() => console.log('Contenedor Blob listo:', userPhotosContainerName))
            .catch(err => console.error('Error creando contenedor Blob:', err));
        clipsContainer = blobService.getContainerClient(clipsContainerName);
        clipsContainer.createIfNotExists()
            .then(() => console.log('Contenedor Clips listo:', clipsContainerName))
            .catch(err => console.error('Error creando contenedor Clips:', err));
    }
    catch (e) {
        console.error('Error iniciando BlobServiceClient:', e);
        blobService = null;
    }
}
function sanitizeForBlob(name) {
    return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}
async function uploadProfileImage(email, file) {
    if (!blobService || !userPhotosContainer)
        return null;
    const ext = file.originalname.split('.').pop() || 'bin';
    const blobName = `${sanitizeForBlob(email)}_${Date.now()}.${ext}`;
    const blockBlob = userPhotosContainer.getBlockBlobClient(blobName);
    await blockBlob.uploadData(file.buffer, { blobHTTPHeaders: { blobContentType: file.mimetype } });
    return blockBlob.url;
}
async function deleteProfileImage(url) {
    try {
        if (!blobService || !userPhotosContainer)
            return false;
        const parts = url.split('/');
        const blobName = parts[parts.length - 1];
        const client = userPhotosContainer.getBlockBlobClient(blobName);
        await client.deleteIfExists();
        return true;
    }
    catch (e) {
        console.error('Error eliminando blob:', e);
        return false;
    }
}
//permitir solicitudes desde el frontend
app.use(cors({
    origin: ['http://localhost:4200', 'https://mini-banco77.azurewebsites.net'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-role', 'x-user-email'],
    credentials: false
}));
// Express 5: evita usar '*' con path-to-regexp; el middleware de cors ya maneja preflight
//servir página de prueba estatica para multipart
app.get('/upload-test', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/upload-test.html'));
});
// Listado de medios para Supervisor desde Blob Storage
app.get('/api/supervisor/media', async (req, res) => {
    try {
        if (!blobService || !clipsContainer) {
            res.status(503).json({ success: false, message: 'Blob no configurado' });
            return;
        }
        const prefix = (req.query['prefix'] || '').trim();
        const type = (req.query['type'] || '').trim().toLowerCase(); // 'clip'|'snapshot' opcional
        const max = Math.min(Number(req.query['max'] || 100), 500);
        const items = [];
        const iter = clipsContainer.listBlobsFlat({ prefix: prefix || undefined });
        for await (const blob of iter) {
            const name = blob.name;
            if (type && !name.toLowerCase().includes(type))
                continue;
            const url = clipsContainer.getBlobClient(name).url;
            items.push({ name, url, size: blob.properties.contentLength || 0, lastModified: blob.properties.lastModified?.toISOString() || '' });
            if (items.length >= max)
                break;
        }
        res.json({ success: true, items });
    }
    catch (e) {
        console.error('Error listando media supervisor:', e);
        res.status(500).json({ success: false, message: 'Error listando media' });
    }
});
//agregar un middleware de registro para depurar las rutas
app.use((req, res, next) => {
    console.log(`Solicitud recibida: ${req.method} ${req.path}`);
    next();
});
//endpoint de prueba para verificar la conexión
app.get('/test-db', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT 1 AS test');
        res.status(200).json({ message: 'Conexión exitosa', result: result.recordset });
    }
    catch (err) {
        console.error('Error al conectar con la base de datos:', err);
        res.status(500).json({ message: 'Error al conectar con la base de datos' });
    }
});
// Endpoint de salud simple (no depende de la DB)
app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});
// Alias común para probes
app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});
// Endpoint para iniciar sesión con verificación de contraseñas
app.post('/login', async (req, res) => {
    const rawEmail = req.body.email;
    const rawPassword = req.body.password;
    //normalizar entrada
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const password = typeof rawPassword === 'string' ? rawPassword.trim() : '';
    // Demo login sin BD
    if (allowDemoLogin && email === demoEmail && password === demoPass) {
        res.status(200).json({ success: true, message: 'Login demo exitoso', user: { email: demoEmail, role: demoRole, profileImageUrl: '/assets/default-profile.png' } });
        return;
    }
    try {
        const result = await pool
            .request()
            .input('email', email)
            .query('SELECT email, password, role, profileImageUrl FROM Users WHERE email = @email');
        if (result.recordset.length > 0) {
            const user = result.recordset[0];
            console.log('[LOGIN] Usuario encontrado:', { email: user.email, role: user.role });
            const isPasswordValid = await bcrypt.compare(password, user.password);
            console.log('[LOGIN] Resultado comparación contraseña:', isPasswordValid);
            if (isPasswordValid) {
                res.status(200).json({ success: true, message: 'Login exitoso', user: { email: user.email, role: user.role, profileImageUrl: user.profileImageUrl || null } });
            }
            else {
                res.status(401).json({ success: false, message: 'Credenciales incorrectas' });
            }
        }
        else {
            // Fallback demo si el usuario no existe y están habilitadas credenciales demo
            if (allowDemoLogin && email === demoEmail && password === demoPass) {
                res.status(200).json({ success: true, message: 'Login demo exitoso', user: { email: demoEmail, role: demoRole, profileImageUrl: '/assets/default-profile.png' } });
            }
            else {
                res.status(401).json({ success: false, message: 'Credenciales incorrectas' });
            }
        }
    }
    catch (err) {
        console.error('Error en /login:', err);
        // Si hay error de BD, permitir demo login
        if (allowDemoLogin && email === demoEmail && password === demoPass) {
            res.status(200).json({ success: true, message: 'Login demo exitoso', user: { email: demoEmail, role: demoRole, profileImageUrl: '/assets/default-profile.png' } });
        }
        else {
            res.status(500).json({ success: false, message: 'Error interno del servidor' });
        }
    }
});
// Asegurar que las rutas de la API no sean interceptadas
app.use('/api', (req, res, next) => {
    console.log(`Ruta de la API: ${req.method} ${req.path}`);
    next();
});
// Configurar las rutas de la API
app.post('/api/register', upload.single('photo'), async (req, res) => {
    const body = req.body || {};
    const rawEmail = body.email;
    const rawPassword = body.password;
    const role = body.role;
    const adminPassword = body.adminPassword;
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const password = typeof rawPassword === 'string' ? rawPassword.trim() : '';
    const file = req.file;
    console.log('Datos recibidos en /api/register:', { email, role, adminPassword, hasFile: !!file });
    try {
        if (!email || !password || !role) {
            console.log('Faltan datos obligatorios');
            res.status(400).json({ success: false, message: 'Faltan datos obligatorios' });
            return;
        }
        if (role === 'admin' && adminPassword !== adminKey) {
            console.log('Clave de administrador incorrecta');
            res.status(400).json({ success: false, message: 'Clave de administrador incorrecta' });
            return;
        }
        const existing = await pool.request().input('email', email).query('SELECT email FROM Users WHERE email = @email');
        if (existing.recordset.length > 0) {
            console.log('Correo ya registrado');
            res.status(409).json({ success: false, message: 'El correo ya está registrado.' });
            return;
        }
        console.log('Iniciando encriptación de contraseña...');
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log('Contraseña encriptada');
        const defaultProfile = '/assets/foto de perfil predeterminada.jpg';
        let profileImageUrl = null;
        if (file) {
            const allowed = ['image/png', 'image/jpeg', 'image/webp'];
            if (!allowed.includes(file.mimetype)) {
                console.log('Tipo de archivo no permitido');
                res.status(400).json({ success: false, message: 'Formato de imagen no permitido (PNG/JPEG/WebP)' });
                return;
            }
            profileImageUrl = await uploadProfileImage(email, file);
        }
        else {
            // Asignar imagen por defecto si no se subió archivo
            profileImageUrl = defaultProfile;
        }
        console.log('Insertando usuario...');
        await pool
            .request()
            .input('email', email)
            .input('password', hashedPassword)
            .input('role', role)
            .input('profileImageUrl', profileImageUrl)
            .query('INSERT INTO Users (email, password, role, profileImageUrl) VALUES (@email, @password, @role, @profileImageUrl)');
        res.status(201).json({ success: true, message: 'Usuario registrado con éxito.', user: { email, role, profileImageUrl } });
    }
    catch (err) {
        console.error('Error en /api/register:', { message: err?.message, stack: err?.stack, code: err?.code });
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});
// Mover las rutas de la API antes de servir contenido estático
app.get('/api/users', async (req, res) => {
    try {
        const result = await pool.request().query('SELECT email, role, profileImageUrl FROM Users');
        const users = result.recordset || [];
        if (allowDemoLogin) {
            users.push({ email: demoEmail, role: demoRole, profileImageUrl: '/assets/default-profile.png' });
        }
        console.log('Usuarios obtenidos:', users);
        res.status(200).json({ success: true, users });
    }
    catch (err) {
        console.error('Error en /api/users:', { message: err?.message, stack: err?.stack, code: err?.code });
        // Fallback con usuario demo si BD falla
        if (allowDemoLogin) {
            res.status(200).json({ success: true, users: [{ email: demoEmail, role: demoRole, profileImageUrl: '/assets/default-profile.png' }] });
        }
        else {
            res.status(500).json({ success: false, message: 'Error interno del servidor' });
        }
    }
});
// Actualizar foto de perfil (reemplazo) usando email como identificador
app.put('/api/users/:email/photo', upload.single('photo'), async (req, res) => {
    const emailParam = (req.params['email'] || '').trim().toLowerCase();
    const file = req.file;
    if (!emailParam || !file) {
        res.status(400).json({ success: false, message: 'Email o archivo faltante.' });
        return;
    }
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
        res.status(400).json({ success: false, message: 'Formato no permitido.' });
        return;
    }
    try {
        const userResult = await pool.request().input('email', emailParam).query('SELECT profileImageUrl, role FROM Users WHERE email = @email');
        if (userResult.recordset.length === 0) {
            res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
            return;
        }
        const current = userResult.recordset[0];
        if (current.profileImageUrl) {
            await deleteProfileImage(current.profileImageUrl);
        }
        const newUrl = await uploadProfileImage(emailParam, file);
        await pool.request().input('email', emailParam).input('profileImageUrl', newUrl).query('UPDATE Users SET profileImageUrl = @profileImageUrl WHERE email = @email');
        res.status(200).json({ success: true, message: 'Foto actualizada.', user: { email: emailParam, role: current.role, profileImageUrl: newUrl } });
    }
    catch (e) {
        console.error('Error en PUT /api/users/:email/photo', e);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});
// Eliminar foto de perfil
app.delete('/api/users/:email/photo', async (req, res) => {
    const emailParam = (req.params['email'] || '').trim().toLowerCase();
    if (!emailParam) {
        res.status(400).json({ success: false, message: 'Email faltante.' });
        return;
    }
    try {
        const userResult = await pool.request().input('email', emailParam).query('SELECT profileImageUrl, role FROM Users WHERE email = @email');
        if (userResult.recordset.length === 0) {
            res.status(404).json({ success: false, message: 'Usuario no encontrado.' });
            return;
        }
        const current = userResult.recordset[0];
        if (current.profileImageUrl) {
            await deleteProfileImage(current.profileImageUrl);
        }
        const defaultProfile = '/assets/foto de perfil predeterminada.jpg';
        await pool.request().input('email', emailParam).input('profileImageUrl', defaultProfile).query('UPDATE Users SET profileImageUrl = @profileImageUrl WHERE email = @email');
        res.status(200).json({ success: true, message: 'Foto eliminada. Se asignó imagen por defecto.', user: { email: emailParam, role: current.role, profileImageUrl: defaultProfile } });
    }
    catch (e) {
        console.error('Error en DELETE /api/users/:email/photo', e);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});
// Middleware para servir contenido estático
app.use(express.static(path.join(__dirname, '../dist/mini-proyecto')));
// Middleware para redirigir rutas no relacionadas con la API
app.use((req, res, next) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, '../dist/mini-proyecto/index.html'));
    }
    else {
        next();
    }
});
import fs from 'fs';
// Reportes y envío por correo
import nodemailer from 'nodemailer';
import cron from 'node-cron';
// Readiness: verifica que el build está presente
app.get('/ready', (_req, res) => {
    try {
        const staticDir = path.join(__dirname, '../dist/mini-proyecto');
        const hasIndex = fs.existsSync(staticDir) && fs.existsSync(path.join(staticDir, 'index.html'));
        res.status(hasIndex ? 200 : 503).json({ status: hasIndex ? 'ready' : 'not-ready' });
    }
    catch {
        res.status(503).json({ status: 'not-ready' });
    }
});
// ========================= Endpoints Cajero (MVP stub) =========================
const mesasMem = [
    { id: 1, nombre: 'Mesa 1', tipo: 'pool', estado: 'libre', tarifaBase: 12000, fraccionMinutos: 30 },
    { id: 2, nombre: 'Mesa 2', tipo: 'tres_bandas', estado: 'mantenimiento', tarifaBase: 15000, fraccionMinutos: 30 },
    { id: 3, nombre: 'Mesa 3', tipo: 'snooker', estado: 'ocupada', tarifaBase: 20000, fraccionMinutos: 15 },
];
let sesionesMem = [];
let productosMem = [
    { id: 1, nombre: 'Gaseosa', precio: 5000, categoria: 'bebida' },
    { id: 2, nombre: 'Cerveza', precio: 8000, categoria: 'bebida' },
    { id: 3, nombre: 'Alquiler taco', precio: 7000, categoria: 'alquiler' },
];
let ventasMem = [];
let incidenciasMem = [];
let settingsCache = null;
async function ensureSettingsTable() {
    try {
        await pool.request().query(`IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Settings]') AND type in (N'U'))
       CREATE TABLE [dbo].[Settings] (
         [id] INT IDENTITY(1,1) PRIMARY KEY,
         [key] NVARCHAR(64) NOT NULL,
         [value] NVARCHAR(256) NOT NULL
       );`);
    }
    catch (e) {
        console.error('Error asegurando tabla Settings:', e);
    }
}
async function loadSettings() {
    try {
        await ensureSettingsTable();
        const rs = await pool.request().query("SELECT [key],[value] FROM [dbo].[Settings]");
        const map = new Map(rs.recordset.map((r) => [r.key, r.value]));
        const fr = Number(map.get('fraccionMinutos'));
        const pol = (map.get('redondeoPolitica') || 'a15');
        const cfg = { fraccionMinutos: fr === 15 ? 15 : 30, redondeoPolitica: pol };
        settingsCache = cfg;
        return cfg;
    }
    catch (e) {
        console.warn('Usando defaults de Settings por error de carga:', e);
        const def = { fraccionMinutos: 30, redondeoPolitica: 'a15' };
        settingsCache = def;
        return def;
    }
}
async function saveSettings(s) {
    await ensureSettingsTable();
    const req = pool.request();
    await req.query("DELETE FROM [dbo].[Settings] WHERE [key] IN ('fraccionMinutos','redondeoPolitica')");
    await pool.request().input('key', 'fraccionMinutos').input('value', String(s.fraccionMinutos)).query("INSERT INTO [dbo].[Settings]([key],[value]) VALUES (@key,@value)");
    await pool.request().input('key', 'redondeoPolitica').input('value', s.redondeoPolitica).query("INSERT INTO [dbo].[Settings]([key],[value]) VALUES (@key,@value)");
    settingsCache = s;
}
// -------------------- Stores (tiendas) endpoints --------------------
app.get('/api/stores', async (_req, res) => {
    try {
        const p = await getPool();
        const rs = await p.request().query("SELECT id, name FROM dbo.Stores WHERE active = 1 ORDER BY name ASC");
        res.json({ success: true, stores: rs.recordset });
    }
    catch (e) {
        console.error('[Stores][List] Error:', e);
        res.status(500).json({ success: false, message: 'Error obteniendo tiendas' });
    }
});
app.post('/api/store-login', async (req, res) => {
    const { storeId, name, password } = req.body || {};
    if (!password || (!storeId && !name)) {
        res.status(400).json({ success: false, message: 'Faltan datos de tienda' });
        return;
    }
    try {
        const p = await getPool();
        const r = p.request();
        let sqlText = 'SELECT TOP 1 id, name, passwordHash, active FROM dbo.Stores WHERE active = 1 AND ';
        if (storeId) {
            sqlText += 'id = @id';
            r.input('id', storeId);
        }
        else {
            sqlText += 'name = @name';
            r.input('name', name);
        }
        const rs = await r.query(sqlText);
        const store = rs.recordset?.[0];
        if (!store) {
            res.status(404).json({ success: false, message: 'Tienda no encontrada o inactiva' });
            return;
        }
        const ok = await bcrypt.compare(password, store.passwordHash);
        if (!ok) {
            res.status(401).json({ success: false, message: 'Contraseña de tienda incorrecta' });
            return;
        }
        // Auditoría simple
        try {
            await p.request()
                .input('entidad', 'Store')
                .input('accion', 'LOGIN')
                .input('detalle', `storeId=${store.id}, name=${store.name}, by=${req.userEmail || ''}`)
                .query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(@entidad, @accion, @detalle)");
        }
        catch (ae) {
            console.warn('[Stores][Audit] fallo auditoría:', ae);
        }
        res.json({ success: true, store: { id: store.id, name: store.name } });
    }
    catch (e) {
        console.error('[Stores][Login] Error:', e);
        res.status(500).json({ success: false, message: 'Error validando tienda' });
    }
});
// Mesas desde SQL
app.get('/api/mesas', async (req, res) => {
    try {
        const storeId = Number(req.query['storeId'] || '');
        let sql = 'SELECT id, nombre, tipo, estado FROM dbo.Mesas';
        const params = {};
        if (storeId) {
            sql += ' WHERE storeId = @storeId';
            params.storeId = storeId;
        }
        sql += ' ORDER BY id';
        const r = await query(sql, params);
        res.json({ success: true, mesas: r.recordset });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
// SQL-backed Mesas list (prefer DB if available)
app.get('/api/mesas-sql', async (_req, res) => {
    try {
        const r = await query('SELECT id, nombre, tipo, estado FROM dbo.Mesas ORDER BY id');
        res.json({ success: true, mesas: r.recordset });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
// Register store with initial configuration (mesas and optional tariffs)
app.post('/api/stores/register-config', async (req, res) => {
    const { name, password, tables, defaultFraccionMinutos } = req.body || {};
    if (!name || !password || !Array.isArray(tables) || tables.length === 0) {
        res.status(400).json({ success: false, message: 'name, password y tables son requeridos' });
        return;
    }
    try {
        const p = await getPool();
        // Evitar duplicados
        const ex = await p.request().input('name', name).query('SELECT id FROM dbo.Stores WHERE name=@name');
        if (ex.recordset.length) {
            res.status(409).json({ success: false, message: 'La tienda ya existe' });
            return;
        }
        const hash = await bcrypt.hash(password, 10);
        const ins = await p.request()
            .input('name', name)
            .input('pass', hash)
            .query('INSERT INTO dbo.Stores(name,passwordHash,active) OUTPUT INSERTED.id VALUES(@name,@pass,1)');
        const storeId = ins.recordset[0].id;
        const defFrac = defaultFraccionMinutos === 15 ? 15 : 30;
        let mesasCreated = 0;
        for (const t of tables) {
            const tipo = (t?.tipo || 'pool');
            const cantidad = Math.max(0, Number(t?.cantidad || 0));
            const tarifa = (t?.tarifaBase !== undefined && t?.tarifaBase !== null) ? Number(t.tarifaBase) : null;
            const frac = (t?.fraccionMinutos === 15 ? 15 : (t?.fraccionMinutos === 30 ? 30 : defFrac));
            // Upsert MesaTarifas si hay tarifa
            if (tarifa !== null) {
                const rt = await p.request()
                    .input('storeId', storeId)
                    .input('tipo', tipo)
                    .query('SELECT id FROM dbo.MesaTarifas WHERE storeId=@storeId AND tipo=@tipo');
                if (rt.recordset.length) {
                    await p.request()
                        .input('storeId', storeId)
                        .input('tipo', tipo)
                        .input('tarifa', tarifa)
                        .input('frac', frac)
                        .query('UPDATE dbo.MesaTarifas SET tarifa=@tarifa, fraccionMinutos=@frac, createdAt=SYSUTCDATETIME() WHERE storeId=@storeId AND tipo=@tipo');
                }
                else {
                    await p.request()
                        .input('storeId', storeId)
                        .input('tipo', tipo)
                        .input('tarifa', tarifa)
                        .input('frac', frac)
                        .query('INSERT INTO dbo.MesaTarifas(storeId,tipo,tarifa,fraccionMinutos) VALUES(@storeId,@tipo,@tarifa,@frac)');
                }
            }
            // Crear mesas
            for (let i = 0; i < cantidad; i++) {
                const nombre = (t?.nombres?.[i]) || (tipo === 'pool' ? `Mesa Pool #${i + 1}` : (tipo === 'tres_bandas' ? `Mesa 3 bandas #${i + 1}` : `Mesa Snooker #${i + 1}`));
                await p.request()
                    .input('nombre', nombre)
                    .input('tipo', tipo)
                    .input('estado', 'libre')
                    .input('storeId', storeId)
                    .input('frac', frac)
                    .input('tarifa', tarifa)
                    .query('INSERT INTO dbo.Mesas(nombre,tipo,estado,storeId,fraccionMinutos,tarifaBase) VALUES(@nombre,@tipo,@estado,@storeId,@frac,@tarifa)');
                mesasCreated++;
            }
        }
        // Auditoría básica
        try {
            await p.request()
                .input('entidad', 'Settings')
                .input('accion', 'STORE_REGISTER_CONFIG')
                .input('detalle', `storeId=${storeId}, name=${name}, mesas=${mesasCreated}`)
                .query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(@entidad, @accion, @detalle)");
        }
        catch { }
        res.json({ success: true, store: { id: storeId, name }, mesasCreated });
    }
    catch (e) {
        console.error('[Stores][RegisterConfig] Error:', e);
        res.status(500).json({ success: false, message: 'Error registrando tienda y configuración', detail: String(e) });
    }
});
// Abrir sesión en SQL
app.post('/api/sesiones', requireRole(['owner', 'admin', 'cashier']), async (req, res) => {
    try {
        const { mesaId, empleadoApertura, minutosContratados, clienteNombre } = req.body || {};
        if (!mesaId) {
            res.status(400).json({ success: false, message: 'mesaId requerido' });
            return;
        }
        await query('UPDATE dbo.Mesas SET estado = N\'ocupada\', updatedAt = SYSUTCDATETIME() WHERE id=@mesaId', { mesaId });
        await query('INSERT INTO dbo.Sesiones(mesaId, estado, detalle) VALUES(@mesaId, N\'abierta\', @detalle)', {
            mesaId,
            detalle: JSON.stringify({ empleadoApertura, minutosContratados, clienteNombre })
        });
        const r = await query('SELECT TOP 1 id, mesaId, inicio, estado FROM dbo.Sesiones WHERE mesaId=@mesaId ORDER BY id DESC', { mesaId });
        const ses = r.recordset[0];
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Sesion', N'ABRIR', @d)", { d: `mesaId=${mesaId}, sesionId=${ses.id}, by=${req.userEmail || ''}` });
        res.json({ success: true, sesion: ses });
    }
    catch (e) {
        res.status(500).json({ success: false, message: 'Error abriendo sesión', detail: String(e) });
    }
});
// Obtener sesión abierta por mesa
app.get('/api/sesiones/abierta', async (req, res) => {
    const mesaId = Number(req.query['mesaId'] || '');
    if (!mesaId) {
        res.status(400).json({ success: false, message: 'mesaId requerido' });
        return;
    }
    try {
        const r = await query("SELECT TOP 1 id, mesaId, inicio, estado FROM dbo.Sesiones WHERE mesaId=@mesaId AND estado=N'abierta' ORDER BY id DESC", { mesaId });
        if (!r.recordset.length) {
            res.status(404).json({ success: false, message: 'No hay sesión abierta' });
            return;
        }
        res.json({ success: true, sesion: r.recordset[0] });
    }
    catch (e) {
        res.status(500).json({ success: false, message: 'Error consultando sesión', detail: String(e) });
    }
});
app.post('/api/sesiones/:id/extend', requireRole(['owner', 'admin', 'cashier']), async (req, res) => {
    const id = Number(req.params['id']);
    const { minutos } = req.body || {};
    try {
        const cur = await query('SELECT TOP 1 id, detalle, estado FROM dbo.Sesiones WHERE id=@id', { id });
        if (!cur.recordset.length || cur.recordset[0].estado !== 'abierta') {
            res.status(404).json({ success: false, message: 'Sesión no encontrada' });
            return;
        }
        const detalle = cur.recordset[0].detalle ? JSON.parse(cur.recordset[0].detalle) : {};
        detalle.minutosContratados = (Number(detalle.minutosContratados) || 0) + Number(minutos || 0);
        await query('UPDATE dbo.Sesiones SET detalle=@detalle WHERE id=@id', { id, detalle: JSON.stringify(detalle) });
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Sesion', N'EXTENDER', @d)", { d: `sesionId=${id}, minutos=${minutos}, by=${req.userEmail || ''}` });
        res.json({ success: true });
    }
    catch (e) {
        res.status(500).json({ success: false, message: 'Error extendiendo sesión', detail: String(e) });
    }
});
app.post('/api/sesiones/:id/cerrar', requireRole(['owner', 'admin', 'cashier']), async (req, res) => {
    const id = Number(req.params['id']);
    const { empleadoCierre, metodoPago } = req.body || {};
    try {
        const sRes = await query('SELECT TOP 1 id, mesaId, inicio, detalle, estado FROM dbo.Sesiones WHERE id=@id', { id });
        if (!sRes.recordset.length || sRes.recordset[0].estado !== 'abierta') {
            res.status(404).json({ success: false, message: 'Sesión no encontrada' });
            return;
        }
        const s = sRes.recordset[0];
        const fin = new Date();
        const durMin = Math.ceil((fin.getTime() - new Date(s.inicio).getTime()) / 60000);
        const settings = settingsCache || await loadSettings();
        const fraccion = settings.fraccionMinutos;
        let minutosFacturables = durMin;
        if (settings.redondeoPolitica === 'a15') {
            const unidad = fraccion;
            const bloques = Math.ceil(minutosFacturables / unidad);
            minutosFacturables = bloques * unidad;
        }
        else if (settings.redondeoPolitica === 'tolerancia5') {
            const unidad = fraccion;
            const resto = minutosFacturables % unidad;
            if (resto > 5)
                minutosFacturables = (Math.floor(minutosFacturables / unidad) + 1) * unidad;
        }
        // Obtener tarifa base desde Mesas (se puede ampliar con tabla de tarifas)
        const mRes = await query('SELECT TOP 1 tipo FROM dbo.Mesas WHERE id=@mesaId', { mesaId: s.mesaId });
        const tipo = (mRes.recordset[0]?.tipo || 'pool');
        const tarifaBase = tipo === 'pool' ? 12000 : tipo === 'tres_bandas' ? 15000 : 20000;
        const bloques = Math.ceil(minutosFacturables / fraccion);
        const total = bloques * (tarifaBase * (fraccion / 60));
        const totalRounded = Math.max(0, Math.round(total));
        await query("UPDATE dbo.Sesiones SET fin=SYSUTCDATETIME(), estado=N'cerrada', total=@total, detalle=@detalle WHERE id=@id", {
            id,
            total: totalRounded,
            detalle: JSON.stringify({ empleadoCierre, metodoPago, durMin, minutosFacturables })
        });
        await query("UPDATE dbo.Mesas SET estado=N'libre', updatedAt=SYSUTCDATETIME() WHERE id=@mesaId", { mesaId: s.mesaId });
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Sesion', N'CERRAR', @d)", { d: `sesionId=${id}, total=${totalRounded}, by=${req.userEmail || ''}` });
        res.json({ success: true, total: totalRounded });
    }
    catch (e) {
        res.status(500).json({ success: false, message: 'Error cerrando sesión', detail: String(e) });
    }
});
app.get('/api/productos', async (_req, res) => {
    try {
        const r = await query('SELECT id, nombre, precio, favorito, activo FROM dbo.Productos WHERE activo=1 ORDER BY favorito DESC, nombre');
        res.json({ success: true, productos: r.recordset });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
app.get('/api/productos-sql', async (_req, res) => {
    try {
        const r = await query('SELECT id, nombre, precio, favorito, activo FROM dbo.Productos WHERE activo=1 ORDER BY favorito DESC, nombre');
        res.json({ success: true, productos: r.recordset });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
app.post('/api/ventas', requireRole(['owner', 'admin', 'cashier']), async (req, res) => {
    const { sesionId, metodo, lineas } = req.body || {};
    if (!metodo || !Array.isArray(lineas) || lineas.length === 0) {
        res.status(400).json({ success: false, error: 'BAD_REQUEST' });
        return;
    }
    try {
        const total = lineas.reduce((s, l) => s + Number(l.precio) * Number(l.cantidad), 0);
        await query('INSERT INTO dbo.Ventas(sesionId, metodo, total) VALUES(@sesionId, @metodo, @total)', { sesionId: sesionId || null, metodo, total });
        const v = await query('SELECT TOP 1 id FROM dbo.Ventas ORDER BY id DESC');
        const ventaId = v.recordset[0].id;
        for (const l of lineas) {
            await query('INSERT INTO dbo.VentaLineas(ventaId, productoId, nombre, cantidad, precio) VALUES(@ventaId, @productoId, @nombre, @cantidad, @precio)', {
                ventaId,
                productoId: l.productoId || null,
                nombre: l.nombre,
                cantidad: l.cantidad,
                precio: l.precio,
            });
        }
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Venta', N'CREAR', @d)", { d: `ventaId=${ventaId}, total=${total}, by=${req.userEmail || ''}` });
        res.json({ success: true, ventaId, total });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
app.post('/api/ventas-sql', async (req, res) => {
    const { sesionId, metodo, lineas } = req.body || {};
    if (!metodo || !Array.isArray(lineas) || lineas.length === 0) {
        res.status(400).json({ success: false, error: 'BAD_REQUEST' });
        return;
    }
    try {
        const total = lineas.reduce((s, l) => s + Number(l.precio) * Number(l.cantidad), 0);
        await query('INSERT INTO dbo.Ventas(sesionId, metodo, total) VALUES(@sesionId, @metodo, @total)', { sesionId: sesionId || null, metodo, total });
        const v = await query('SELECT TOP 1 id FROM dbo.Ventas ORDER BY id DESC');
        const ventaId = v.recordset[0].id;
        for (const l of lineas) {
            await query('INSERT INTO dbo.VentaLineas(ventaId, productoId, nombre, cantidad, precio) VALUES(@ventaId, @productoId, @nombre, @cantidad, @precio)', {
                ventaId,
                productoId: l.productoId || null,
                nombre: l.nombre,
                cantidad: l.cantidad,
                precio: l.precio,
            });
        }
        res.json({ success: true, ventaId, total });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
app.post('/api/incidencias', requireRole(['owner', 'admin', 'supervisor']), async (req, res) => {
    const { mesaId, sesionId, tipo, descripcion } = req.body || {};
    if (!tipo) {
        res.status(400).json({ success: false, error: 'BAD_REQUEST' });
        return;
    }
    try {
        await query('INSERT INTO dbo.Incidencias(mesaId, sesionId, tipo, descripcion) VALUES(@mesaId, @sesionId, @tipo, @descripcion)', { mesaId: mesaId || null, sesionId: sesionId || null, tipo, descripcion: descripcion || null });
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Incidencia', N'CREAR', @d)", { d: `mesaId=${mesaId || ''}, sesionId=${sesionId || ''}, tipo=${tipo}, by=${req.userEmail || ''}` });
        res.json({ success: true });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
app.post('/api/incidencias-sql', async (req, res) => {
    const { mesaId, sesionId, tipo, descripcion } = req.body || {};
    if (!tipo) {
        res.status(400).json({ success: false, error: 'BAD_REQUEST' });
        return;
    }
    try {
        await query('INSERT INTO dbo.Incidencias(mesaId, sesionId, tipo, descripcion) VALUES(@mesaId, @sesionId, @tipo, @descripcion)', { mesaId: mesaId || null, sesionId: sesionId || null, tipo, descripcion: descripcion || null });
        res.json({ success: true });
    }
    catch (e) {
        res.status(500).json({ success: false, error: 'DB_ERROR', detail: String(e) });
    }
});
// Settings (propietario) persistentes en SQL
app.get('/api/settings', async (_req, res) => {
    const s = await loadSettings();
    res.json({ success: true, settings: s });
});
app.post('/api/settings', requireRole(['owner', 'admin']), async (req, res) => {
    try {
        const body = req.body || {};
        const fr = Number(body.fraccionMinutos) === 15 ? 15 : 30;
        const pol = body.redondeoPolitica === 'tolerancia5' ? 'tolerancia5' : 'a15';
        await saveSettings({ fraccionMinutos: fr, redondeoPolitica: pol });
        await query("INSERT INTO dbo.Auditoria(entidad, accion, detalle) VALUES(N'Settings', N'ACTUALIZAR', @d)", { d: `fraccionMinutos=${fr}, redondeoPolitica=${pol}, by=${req.userEmail || ''}` });
        res.json({ success: true, settings: { fraccionMinutos: fr, redondeoPolitica: pol } });
    }
    catch (e) {
        console.error('Error guardando settings:', e);
        res.status(500).json({ success: false, message: 'Error guardando settings' });
    }
});
app.listen(port, () => {
    const staticDir = path.join(__dirname, '../dist/mini-proyecto');
    console.log('==== STARTUP INFO ====');
    console.log(`Puerto: ${port}`);
    console.log(`Static dir esperado: ${staticDir}`);
    console.log('Static dir existe?', fs.existsSync(staticDir));
    console.log('Blob habilitado?', !!blobService);
    console.log('DB conectado?', pool.connected);
    console.log('Servidor corriendo en puerto', port);
    console.log('=======================');
});
// Manejo de errores globales para diagnosticar salidas inesperadas
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});
// ========================= Reportes y correo =========================
// SMTP transporter (configurable por .env)
const smtpHost = process.env['SMTP_HOST'];
const smtpPort = parseInt(process.env['SMTP_PORT'] || '587', 10);
const smtpUser = process.env['SMTP_USER'];
const smtpPass = process.env['SMTP_PASS'];
const smtpFrom = process.env['SMTP_FROM'] || smtpUser;
let mailer = null;
if (smtpHost && smtpUser && smtpPass) {
    mailer = nodemailer.createTransport({ host: smtpHost, port: smtpPort, secure: false, auth: { user: smtpUser, pass: smtpPass } });
}
async function generarCSVIngresos(fechaIni, fechaFin) {
    const name = `reporte_${fechaIni.toISOString().slice(0, 10)}_${fechaFin.toISOString().slice(0, 10)}.csv`;
    const outDir = path.join(__dirname, '../dist-server/reports');
    fs.mkdirSync(outDir, { recursive: true });
    const filePath = path.join(outDir, name);
    // TODO: reemplazar por consulta real a la BD
    const rows = [
        ['fecha', 'mesa', 'tipo', 'minutos', 'precio'],
        [new Date().toISOString().slice(0, 10), 'Mesa 1', 'pool', '30', '5000']
    ];
    fs.writeFileSync(filePath, rows.map(r => r.join(',')).join('\n'), 'utf8');
    return { path: filePath, name };
}
async function subirABlobSiGrande(filePath, fileName) {
    try {
        const stats = fs.statSync(filePath);
        if (!blobService || stats.size < 10 * 1024 * 1024) { // <10MB enviar adjunto directamente
            return {};
        }
        const containerName = (userPhotosContainerName || 'userphotos');
        const containerClient = blobService.getContainerClient(containerName);
        if (!(await containerClient.exists())) {
            await containerClient.create();
        }
        const blobClient = containerClient.getBlockBlobClient(`reports/${fileName}`);
        const stream = fs.createReadStream(filePath);
        await blobClient.uploadStream(stream);
        const expiresOn = new Date(Date.now() + 1000 * 60 * 60); // 1h
        const sas = await blobClient.generateSasUrl({ expiresOn, permissions: 'r' });
        return { sasUrl: sas };
    }
    catch (e) {
        console.error('Error subiendo reporte a Blob', e);
        return {};
    }
}
async function enviarReporte(emailDestino, filePath, fileName, asunto) {
    if (!mailer)
        throw new Error('SMTP no configurado');
    const blobLink = await subirABlobSiGrande(filePath, fileName);
    const options = {
        from: smtpFrom,
        to: emailDestino,
        subject: asunto,
        text: blobLink.sasUrl ? `Tu reporte está disponible: ${blobLink.sasUrl}` : 'Adjunto reporte.'
    };
    if (!blobLink.sasUrl) {
        options.attachments = [{ filename: fileName, path: filePath }];
    }
    await mailer.sendMail(options);
}
// Endpoint manual (admin) para generar y enviar
app.post('/api/reports/send', async (req, res) => {
    try {
        const email = (req.body?.email || '').trim().toLowerCase();
        const period = (req.body?.period || 'monthly');
        if (!email) {
            res.status(400).json({ success: false, message: 'Email requerido' });
            return;
        }
        const now = new Date();
        const inicio = period === 'daily' ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(now.getFullYear(), now.getMonth(), 1);
        const fin = period === 'daily' ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const file = await generarCSVIngresos(inicio, fin);
        await enviarReporte(email, file.path, file.name, `Reporte ${period} ${inicio.toISOString().slice(0, 10)} - ${fin.toISOString().slice(0, 10)}`);
        res.status(200).json({ success: true, message: 'Reporte enviado' });
    }
    catch (e) {
        console.error('send report error', e);
        res.status(500).json({ success: false, message: 'Error enviando reporte' });
    }
});
// Tareas programadas: diario 23:55 y mensual 1er día 00:10
cron.schedule('55 23 * * *', async () => {
    try {
        const hoy = new Date();
        const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59);
        const file = await generarCSVIngresos(inicio, fin);
        const destinos = (process.env['REPORT_EMAILS'] || '').split(',').map(s => s.trim()).filter(Boolean);
        for (const email of destinos) {
            await enviarReporte(email, file.path, file.name, `Reporte diario ${inicio.toISOString().slice(0, 10)}`);
        }
        console.log('Reporte diario enviado a', destinos);
    }
    catch (e) {
        console.error('cron diario error', e);
    }
});
cron.schedule('10 0 1 * *', async () => {
    try {
        const hoy = new Date();
        const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        const fin = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
        const file = await generarCSVIngresos(inicio, fin);
        const destinos = (process.env['REPORT_EMAILS'] || '').split(',').map(s => s.trim()).filter(Boolean);
        for (const email of destinos) {
            await enviarReporte(email, file.path, file.name, `Reporte mensual ${inicio.toISOString().slice(0, 10)} - ${fin.toISOString().slice(0, 10)}`);
        }
        console.log('Reporte mensual enviado a', destinos);
    }
    catch (e) {
        console.error('cron mensual error', e);
    }
});
