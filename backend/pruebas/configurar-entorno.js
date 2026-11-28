// Se ejecuta antes de cada archivo de pruebas: entorno de pruebas y base de datos aparte.
// Las variables que ya vengan del sistema (por ejemplo, en GitHub Actions) tienen prioridad.
process.env.NODE_ENV = 'test';
process.env.DB_HOST ??= '127.0.0.1';
process.env.DB_PORT ??= '3306';
process.env.DB_USER ??= 'puente_app';
process.env.DB_PASSWORD ??= 'local_dev_pw_123';
process.env.DB_NAME = process.env.DB_NAME_PRUEBAS ?? 'puente_pruebas';
process.env.DB_SSL = 'false';
process.env.DB_AUTO_INIT = 'false';
process.env.JWT_SECRET = 'secreto_exclusivo_de_pruebas_0123456789abcdefghijklmnop';
process.env.JWT_EXPIRES_IN = '2h';
process.env.SEED_ADMIN_CORREO = 'admin@puente.test';
process.env.SEED_ADMIN_PASSWORD = 'AdminPrueba123';
process.env.SEED_EDITOR_CORREO = 'editora@puente.test';
process.env.SEED_EDITOR_PASSWORD = 'EditoraPrueba123';
process.env.DICCIONARIO_URL = 'https://diccionario.prueba/api/v2/entries/en/';
process.env.DICCIONARIO_RESPALDO_URL = 'https://respaldo.prueba/definicion/';
process.env.TRADUCCION_URL = 'https://traduccion.prueba/get';

// Los errores 5xx esperados (por ejemplo, la API externa caída) se registran con console.error;
// en las pruebas se ocultan para que la salida sea legible. REGISTRO_PRUEBAS=1 los muestra.
if (!process.env.REGISTRO_PRUEBAS) console.error = console.warn = () => {};
