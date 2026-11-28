// Capa de seguridad HTTP: encabezados (helmet) y límites de uso (express-rate-limit).
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';
import { ErrorApi } from '../utils/ErrorApi.js';

// Política de contenido: el navegador solo ejecuta scripts del propio sitio y solo
// reproduce audio de los dominios del diccionario. Un <script> inyectado no correría.
export const encabezadosSeguros = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'"],
      'img-src': ["'self'", 'data:'],
      'font-src': ["'self'", 'data:'],
      'media-src': ["'self'", 'https://api.dictionaryapi.dev', 'https://ssl.gstatic.com'],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': config.esProduccion ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
});

const limite = (opciones) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // En pruebas el límite es alto para no interferir; las pruebas de seguridad lo prueban aparte
    skip: () => config.esPrueba && !process.env.PROBAR_LIMITES,
    handler: (req, res, next, opts) => next(new ErrorApi(429, opts.message)),
    ...opciones,
  });

// Evita crear cuentas en masa desde una misma IP
export const limiteRegistro = limite({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: 'Se crearon demasiadas cuentas desde tu conexión. Intenta en una hora.',
});

// Protege la cuota de la API externa: 30 búsquedas por minuto por IP
export const limiteDiccionario = limite({
  windowMs: 60 * 1000,
  limit: 30,
  message: 'Hiciste muchas búsquedas seguidas. Espera un minuto.',
});
