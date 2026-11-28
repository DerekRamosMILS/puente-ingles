// Configuración de Express: middlewares globales, rutas de la API, frontend (React) y errores.
// El orden importa: Express ejecuta los middlewares de arriba hacia abajo.
import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config/env.js';
import { pool } from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import recursosRoutes from './routes/recursos.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import { diccionarioRoutes, favoritosRoutes, vocabularioRoutes } from './routes/estudio.routes.js';
import { registrarPeticion } from './middleware/registro.middleware.js';
import { encabezadosSeguros } from './middleware/seguridad.middleware.js';
import { rutaNoEncontrada, manejarErrores } from './middleware/errores.middleware.js';

// El frontend de React se compila (npm run build) en frontend/dist
const carpetaFrontend = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const indexFrontend = `${carpetaFrontend}/index.html`;

// CORS: el frontend propio (mismo dominio) siempre funciona;
// otros dominios solo si están en CORS_ORIGINS (por ejemplo, Vite en desarrollo).
const opcionesCors = {
  origin(origen, responder) {
    responder(null, !origen || config.corsOrigenes.includes(origen));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

export function crearApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render atiende detrás de un proxy

  // 1. Middlewares globales
  app.use(encabezadosSeguros);
  app.use(cors(opcionesCors));
  app.use(express.json({ limit: '20kb' }));
  // En las pruebas no se imprime la bitácora (bastaría con REGISTRO_PRUEBAS=1 para verla)
  if (!config.esPrueba || process.env.REGISTRO_PRUEBAS) app.use(registrarPeticion);

  // 2. API REST
  app.get('/api/salud', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({
      ok: true,
      datos: {
        servicio: 'Puente API',
        estado: 'en línea',
        baseDeDatos: 'conectada',
        entorno: config.entorno,
        version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'local',
      },
    });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/recursos', recursosRoutes);
  app.use('/api/usuarios', usuariosRoutes);
  app.use('/api/favoritos', favoritosRoutes);
  app.use('/api/diccionario', diccionarioRoutes);
  app.use('/api/vocabulario', vocabularioRoutes);
  app.use('/api', rutaNoEncontrada);

  // 3. Frontend: archivos compilados de React y, para cualquier otra ruta GET
  //    (/recursos/12, /diccionario/hello…), el index.html: React Router decide qué mostrar.
  if (existsSync(indexFrontend)) {
    app.use(express.static(carpetaFrontend, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (req, res) => res.sendFile(indexFrontend));
  }

  // 4. Lo que no coincidió con nada → 404, y al final el manejador de errores
  app.use(rutaNoEncontrada);
  app.use(manejarErrores);

  return app;
}
