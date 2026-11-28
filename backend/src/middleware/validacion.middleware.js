// Middlewares de validación: revisan los datos ANTES de llegar al controlador.
// Si algo está mal responden 400 con el detalle de cada campo. Solo los campos
// permitidos pasan a req.datosValidados (lista blanca contra asignación masiva).
import { ErrorApi } from '../utils/ErrorApi.js';
import { TIPOS, NIVELES, HABILIDADES, ROLES, ORDENES_RECURSOS } from '../utils/catalogos.js';
import { leerPaginacion } from '../utils/paginacion.js';
import { normalizarPalabra, esPalabraValida } from '../services/diccionario.service.js';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Letras (con acentos), espacios, punto, guion y apóstrofo: un nombre no necesita < > " ni ;
const NOMBRE = /^[\p{L}][\p{L} .'-]*$/u;

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

function esUrlWeb(valor) {
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function rechazarSiHayErrores(errores, mensaje, next) {
  if (Object.keys(errores).length > 0) {
    next(ErrorApi.solicitudInvalida(mensaje, errores));
    return true;
  }
  return false;
}

// Rechaza campos que la ruta no espera (por ejemplo, mandar "rol" al registrarse)
function camposExtra(cuerpo, permitidos) {
  return Object.keys(cuerpo).filter((campo) => !permitidos.includes(campo));
}

function validarPassword(password, errores) {
  if (password.length < 8 || password.length > 72 || !/\d/.test(password) || !/[A-Za-z]/.test(password))
    errores.password = 'La contraseña necesita de 8 a 72 caracteres, con letras y números.';
}

// :id, :recursoId → entero positivo
export function validarId(nombre = 'id') {
  return (req, res, next) => {
    const valor = String(req.params[nombre] ?? '');
    if (!/^\d{1,10}$/.test(valor) || Number(valor) <= 0) {
      return next(ErrorApi.solicitudInvalida(`El parámetro ${nombre} debe ser un número entero positivo.`));
    }
    req.params[nombre] = Number(valor);
    return next();
  };
}

// Paginación genérica (?pagina=&limite=)
export function validarPaginacion(opciones) {
  return (req, res, next) => {
    const resultado = leerPaginacion(req.query, opciones);
    if (resultado.errores) return next(ErrorApi.solicitudInvalida('La paginación no es válida.', resultado.errores));
    req.paginacion = resultado;
    return next();
  };
}

// GET /api/recursos?nivel=&habilidad=&tipo=&q=&orden=&mios=&pagina=&limite=
export function validarFiltrosRecursos(req, res, next) {
  const { nivel, habilidad, tipo, orden = 'nivel', mios } = req.query;
  const q = texto(req.query.q);
  const errores = {};

  if (nivel && !NIVELES.includes(nivel)) errores.nivel = `Usa uno de: ${NIVELES.join(', ')}.`;
  if (habilidad && !HABILIDADES.includes(habilidad)) errores.habilidad = `Usa uno de: ${HABILIDADES.join(', ')}.`;
  if (tipo && !TIPOS.includes(tipo)) errores.tipo = `Usa uno de: ${TIPOS.join(', ')}.`;
  if (!Object.hasOwn(ORDENES_RECURSOS, orden)) errores.orden = `Usa uno de: ${Object.keys(ORDENES_RECURSOS).join(', ')}.`;
  if (q.length > 60) errores.q = 'La búsqueda admite máximo 60 caracteres.';
  if (mios !== undefined && mios !== 'true') errores.mios = 'mios solo acepta el valor true.';

  const paginacion = leerPaginacion(req.query, { limitePorDefecto: 12, limiteMaximo: 50 });
  Object.assign(errores, paginacion.errores);

  if (rechazarSiHayErrores(errores, 'Los filtros no son válidos.', next)) return;
  req.filtros = { nivel, habilidad, tipo, q, mios: mios === 'true' };
  req.paginacion = { ...paginacion, orden };
  return next();
}

// POST y PUT /api/recursos
export function validarRecurso(req, res, next) {
  const cuerpo = req.body ?? {};
  const errores = {};

  const titulo = texto(cuerpo.titulo);
  const descripcion = texto(cuerpo.descripcion);
  const url = texto(cuerpo.url);
  const { tipo, nivel, habilidad } = cuerpo;

  if (titulo.length < 3 || titulo.length > 120) errores.titulo = 'Escribe un título de 3 a 120 caracteres.';
  if (descripcion.length < 10 || descripcion.length > 500)
    errores.descripcion = 'La descripción debe tener de 10 a 500 caracteres.';
  if (!esUrlWeb(url) || url.length > 255) errores.url = 'Escribe un enlace completo que empiece con https://';
  if (!TIPOS.includes(tipo)) errores.tipo = 'Elige un tipo de recurso válido.';
  if (!NIVELES.includes(nivel)) errores.nivel = 'Elige un nivel entre A1 y C2.';
  if (!HABILIDADES.includes(habilidad)) errores.habilidad = 'Elige una habilidad válida.';

  let duracion = null;
  if (cuerpo.duracion_min !== undefined && cuerpo.duracion_min !== null && cuerpo.duracion_min !== '') {
    duracion = Number(cuerpo.duracion_min);
    if (!Number.isInteger(duracion) || duracion < 1 || duracion > 600)
      errores.duracion_min = 'La duración debe ser un número entero de 1 a 600 minutos.';
  }

  if (cuerpo.requiere_cuenta !== undefined && typeof cuerpo.requiere_cuenta !== 'boolean')
    errores.requiere_cuenta = 'requiere_cuenta debe ser true o false.';

  if (rechazarSiHayErrores(errores, 'Revisa los datos del recurso.', next)) return;

  // Solo estos campos llegan al modelo; cualquier otro dato del cliente (creado_por, id…) se ignora
  req.datosValidados = {
    titulo,
    descripcion,
    url,
    tipo,
    nivel,
    habilidad,
    duracion_min: duracion,
    requiere_cuenta: cuerpo.requiere_cuenta === true,
  };
  return next();
}

// POST /api/auth/login
export function validarLogin(req, res, next) {
  const cuerpo = req.body ?? {};
  const correo = texto(cuerpo.correo).toLowerCase();
  const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';
  const errores = {};

  if (!CORREO.test(correo) || correo.length > 120) errores.correo = 'Escribe un correo válido.';
  if (!password || password.length > 72) errores.password = 'Escribe tu contraseña.';

  if (rechazarSiHayErrores(errores, 'Faltan datos para iniciar sesión.', next)) return;
  req.datosValidados = { correo, password };
  return next();
}

// POST /api/auth/registro (público): siempre crea una cuenta de estudiante
export function validarRegistroPublico(req, res, next) {
  const cuerpo = req.body ?? {};
  const errores = {};
  const extra = camposExtra(cuerpo, ['nombre', 'correo', 'password']);
  if (extra.length) errores.campos = `Campos no permitidos: ${extra.join(', ')}. El rol lo asigna un administrador.`;

  const nombre = texto(cuerpo.nombre);
  const correo = texto(cuerpo.correo).toLowerCase();
  const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';

  if (nombre.length < 2 || nombre.length > 80 || !NOMBRE.test(nombre))
    errores.nombre = 'Escribe tu nombre (2 a 80 letras; sin símbolos).';
  if (!CORREO.test(correo) || correo.length > 120) errores.correo = 'Escribe un correo válido.';
  validarPassword(password, errores);

  if (rechazarSiHayErrores(errores, 'Revisa tus datos.', next)) return;
  req.datosValidados = { nombre, correo, password, rol: 'estudiante' };
  return next();
}

// POST /api/usuarios (solo admin): puede elegir el rol
export function validarUsuarioNuevo(req, res, next) {
  const cuerpo = req.body ?? {};
  const errores = {};
  const nombre = texto(cuerpo.nombre);
  const correo = texto(cuerpo.correo).toLowerCase();
  const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';
  const rol = cuerpo.rol ?? 'editor';

  if (nombre.length < 2 || nombre.length > 80 || !NOMBRE.test(nombre))
    errores.nombre = 'El nombre debe tener de 2 a 80 letras, sin símbolos.';
  if (!CORREO.test(correo) || correo.length > 120) errores.correo = 'Escribe un correo válido.';
  validarPassword(password, errores);
  if (!ROLES.includes(rol)) errores.rol = `El rol debe ser: ${ROLES.join(', ')}.`;

  if (rechazarSiHayErrores(errores, 'Revisa los datos del usuario.', next)) return;
  req.datosValidados = { nombre, correo, password, rol };
  return next();
}

// PATCH /api/usuarios/:id → { rol?, activo? }
export function validarCambioAcceso(req, res, next) {
  const cuerpo = req.body ?? {};
  const errores = {};
  const extra = camposExtra(cuerpo, ['rol', 'activo']);
  if (extra.length) errores.campos = `Solo se puede cambiar rol y activo (sobran: ${extra.join(', ')}).`;
  if (cuerpo.rol === undefined && cuerpo.activo === undefined) errores.campos = 'Envía rol, activo o ambos.';
  if (cuerpo.rol !== undefined && !ROLES.includes(cuerpo.rol)) errores.rol = `El rol debe ser: ${ROLES.join(', ')}.`;
  if (cuerpo.activo !== undefined && typeof cuerpo.activo !== 'boolean') errores.activo = 'activo debe ser true o false.';

  if (rechazarSiHayErrores(errores, 'El cambio de acceso no es válido.', next)) return;
  req.datosValidados = { rol: cuerpo.rol, activo: cuerpo.activo };
  return next();
}

// GET /api/usuarios?rol=&q=&activo=
export function validarFiltrosUsuarios(req, res, next) {
  const { rol, activo } = req.query;
  const q = texto(req.query.q);
  const errores = {};
  if (rol && !ROLES.includes(rol)) errores.rol = `Usa uno de: ${ROLES.join(', ')}.`;
  if (activo !== undefined && !['true', 'false'].includes(activo)) errores.activo = 'activo debe ser true o false.';
  if (q.length > 60) errores.q = 'La búsqueda admite máximo 60 caracteres.';
  const paginacion = leerPaginacion(req.query, { limitePorDefecto: 10, limiteMaximo: 50 });
  Object.assign(errores, paginacion.errores);
  if (rechazarSiHayErrores(errores, 'Los filtros no son válidos.', next)) return;
  req.filtros = { rol, q, activo: activo === undefined ? undefined : activo === 'true' };
  req.paginacion = paginacion;
  return next();
}

// :palabra del diccionario
export function validarPalabra(req, res, next) {
  const palabra = normalizarPalabra(req.params.palabra);
  if (!esPalabraValida(palabra)) {
    return next(
      ErrorApi.solicitudInvalida('Escribe una palabra en inglés (solo letras, espacio, apóstrofo o guion; máximo 40).')
    );
  }
  req.params.palabra = palabra;
  return next();
}

// POST /api/vocabulario → { palabra, nota? }   ·   PUT /api/vocabulario/:id → { nota }
export function validarPalabraNueva(req, res, next) {
  const cuerpo = req.body ?? {};
  const errores = {};
  const palabra = normalizarPalabra(cuerpo.palabra);
  const nota = texto(cuerpo.nota);
  if (!esPalabraValida(palabra)) errores.palabra = 'Escribe una palabra en inglés válida (máximo 40 caracteres).';
  if (nota.length > 200) errores.nota = 'La nota admite máximo 200 caracteres.';
  if (rechazarSiHayErrores(errores, 'Revisa la palabra.', next)) return;
  req.datosValidados = { palabra, nota: nota || null };
  return next();
}

export function validarNota(req, res, next) {
  const cuerpo = req.body ?? {};
  if (typeof cuerpo.nota !== 'string' || cuerpo.nota.trim().length > 200) {
    return next(ErrorApi.solicitudInvalida('Revisa la nota.', { nota: 'La nota es texto de máximo 200 caracteres.' }));
  }
  req.datosValidados = { nota: cuerpo.nota.trim() || null };
  return next();
}

// GET /api/vocabulario?q=
export function validarBusquedaVocabulario(req, res, next) {
  const q = texto(req.query.q);
  if (q.length > 40) return next(ErrorApi.solicitudInvalida('La búsqueda admite máximo 40 caracteres.'));
  req.filtros = { q };
  return next();
}
