// Carga y valida las variables de entorno UNA sola vez.
// Todo el proyecto lee la configuración desde aquí, nunca directo de process.env.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const requeridas = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const faltantes = requeridas.filter((nombre) => !process.env[nombre]);

if (faltantes.length > 0) {
  throw new Error(
    `Faltan variables de entorno: ${faltantes.join(', ')}. ` +
      'Copia backend/.env.example como backend/.env y complétalo.'
  );
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres para que los tokens sean seguros.');
}

const lista = (valor = '') =>
  valor
    .split(',')
    .map((elemento) => elemento.trim())
    .filter(Boolean);

const entorno = process.env.NODE_ENV ?? 'development';

export const config = Object.freeze({
  entorno,
  esPrueba: entorno === 'test',
  esProduccion: entorno === 'production',
  // Rondas de bcrypt: 10 en serio; 4 en pruebas para que la suite corra rápido
  bcryptRondas: entorno === 'test' ? 4 : 10,
  puerto: Number(process.env.PORT) || 3000,
  corsOrigenes: lista(process.env.CORS_ORIGINS),
  db: Object.freeze({
    host: process.env.DB_HOST,
    puerto: Number(process.env.DB_PORT) || 3306,
    usuario: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? '',
    nombre: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true',
    // Render guarda los saltos de línea del certificado como \n literales
    certificadoCA: process.env.DB_SSL_CA ? process.env.DB_SSL_CA.replace(/\\n/g, '\n') : '',
    inicializarAlArrancar: process.env.DB_AUTO_INIT !== 'false',
  }),
  jwt: Object.freeze({
    secreto: process.env.JWT_SECRET,
    expiraEn: process.env.JWT_EXPIRES_IN ?? '2h',
    emisor: 'puente-api',
  }),
  diccionario: Object.freeze({
    // API externa (REST, gratuita y sin llave): https://dictionaryapi.dev
    url: process.env.DICCIONARIO_URL ?? 'https://api.dictionaryapi.dev/api/v2/entries/en/',
    // API de traducción (REST, gratuita): https://mymemory.translated.net/doc/spec.php
    // Respaldo: Wiktionary REST (misma fuente de datos). Se usa si la API principal falla (5xx/403/timeout)
    urlRespaldo: process.env.DICCIONARIO_RESPALDO_URL ?? 'https://en.wiktionary.org/api/rest_v1/page/definition/',
    urlTraduccion: process.env.TRADUCCION_URL ?? 'https://api.mymemory.translated.net/get',
    // Opcional: con un correo, MyMemory sube el límite gratuito de 5 000 a 50 000 palabras al día.
    // Las IP compartidas de Render agotan el límite anónimo y MyMemory responde 429.
    correoTraduccion: process.env.TRADUCCION_CORREO || null,
    timeoutMs: Number(process.env.DICCIONARIO_TIMEOUT_MS) || 5000,
    cacheMinutos: Number(process.env.DICCIONARIO_CACHE_MIN) || 24 * 60,
  }),
  semilla: Object.freeze({
    admin: {
      nombre: process.env.SEED_ADMIN_NOMBRE ?? 'Administración Puente',
      correo: process.env.SEED_ADMIN_CORREO,
      password: process.env.SEED_ADMIN_PASSWORD,
      rol: 'admin',
    },
    editor: {
      nombre: process.env.SEED_EDITOR_NOMBRE ?? 'Equipo editorial',
      correo: process.env.SEED_EDITOR_CORREO,
      password: process.env.SEED_EDITOR_PASSWORD,
      rol: 'editor',
    },
  }),
});
