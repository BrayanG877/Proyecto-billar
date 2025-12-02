# Multi-stage Dockerfile for mini-proyecto (Angular + Express)
# Etapa de build: instala dependencias (dev incluidas), compila Angular y server TS
FROM node:20-alpine AS build
WORKDIR /app
# Copiamos sólo manifiestos primero para aprovechar cache
COPY package*.json ./
# Instalamos dependencias sin ejecutar postinstall (usa --ignore-scripts porque el postinstall requiere fuentes todavía no copiadas)
RUN npm ci --ignore-scripts
# Copiamos el resto del código fuente (angular.json, src/, etc.)
COPY . .
# Ahora sí construimos frontend y backend explícitamente
RUN npm run build && npm run build:server

# Etapa runtime: sólo dependencias de producción y artefactos compilados
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Definimos PORT por si no lo inyecta App Service
ENV PORT=3000
# Copiamos manifests y reinstalamos solo deps de producción (sin scripts de lifecycle)
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
# Copiamos artefactos generados en build
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
# Exponer puerto interno (App Service puede ignorar pero es buena práctica)
EXPOSE 3000
# Comando de inicio
CMD ["node", "dist-server/server.js"]

# Notas:
# - No copiamos .env; usar App Settings.
# - Para subir fotos en Blob añadir en App Service: AZURE_STORAGE_CONNECTION_STRING y AZURE_STORAGE_CONTAINER.
# - Si se quiere reducir aún más la imagen, se puede usar node:20-slim o crear capa distroless (opcional).