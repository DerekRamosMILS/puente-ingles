// Cliente HTTP de la API: agrega el token, convierte errores en ErrorApi y avisa
// a la sesión cuando el servidor responde 401 (token vencido o revocado).
const CLAVE_TOKEN = 'puente.sesion';

export class ErrorApi extends Error {
  constructor(estado, mensaje, detalles) {
    super(mensaje);
    this.estado = estado;
    this.detalles = detalles;
  }
}

let alExpirar = () => {};
export function registrarAlExpirar(funcion) {
  alExpirar = funcion;
}

export function leerSesionGuardada() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE_TOKEN));
    if (!sesion?.token || new Date(sesion.expiraEn) <= new Date()) return null;
    return sesion;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  try {
    if (sesion) localStorage.setItem(CLAVE_TOKEN, JSON.stringify(sesion));
    else localStorage.removeItem(CLAVE_TOKEN);
  } catch {
    /* modo privado sin almacenamiento: la sesión vive solo en memoria */
  }
}

export const CLAVE_ALMACENAMIENTO = CLAVE_TOKEN;

export async function api(ruta, { metodo = 'GET', cuerpo, señal } = {}) {
  const token = leerSesionGuardada()?.token;
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      signal: señal,
      headers: {
        Accept: 'application/json',
        ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
  }

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    /* respuesta sin cuerpo JSON */
  }

  if (!respuesta.ok) {
    if (respuesta.status === 401 && token) alExpirar(datos?.error?.mensaje);
    throw new ErrorApi(
      respuesta.status,
      datos?.error?.mensaje ?? (respuesta.status === 503 ? 'El servidor está despertando. Intenta en unos segundos.' : 'Ocurrió un error inesperado.'),
      datos?.error?.detalles
    );
  }
  return datos;
}

// Convierte un objeto de filtros en query string, omitiendo vacíos
export function aQuery(parametros) {
  const busqueda = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== '' && valor !== false) busqueda.set(clave, String(valor));
  }
  const texto = busqueda.toString();
  return texto ? `?${texto}` : '';
}
