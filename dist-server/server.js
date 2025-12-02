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
app.use(bodyParser.json());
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
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false
}));
// Express 5: evita usar '*' con path-to-regexp; el middleware de cors ya maneja preflight
//servir página de prueba estatica para multipart
app.get('/upload-test', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/upload-test.html'));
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
            res.status(401).json({ success: false, message: 'Credenciales incorrectas' });
        }
    }
    catch (err) {
        console.error('Error en /login:', err);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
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
        const users = result.recordset;
        console.log('Usuarios obtenidos:', users);
        res.status(200).json({ success: true, users });
    }
    catch (err) {
        console.error('Error en /api/users:', { message: err?.message, stack: err?.stack, code: err?.code });
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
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
