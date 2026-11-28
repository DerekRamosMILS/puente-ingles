# Imagen de Puente en dos etapas:
# 1) compila el frontend de React;  2) arma una imagen ligera solo con lo necesario para producción.
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY backend/package*.json backend/
RUN npm ci --prefix backend --omit=dev && npm cache clean --force
COPY backend/ backend/
COPY --from=frontend /app/frontend/dist frontend/dist
# No se ejecuta como root: si alguien vulnerara la app, no tendría permisos de administrador del contenedor
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/salud >/dev/null || exit 1
CMD ["node", "backend/server.js"]
