// Middlewares de autenticación (¿quién eres?) y autorización (¿qué puedes hacer?).
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { Usuario } from '../models/usuario.model.js';
import { ErrorApi } from '../utils/ErrorApi.js';
import { tienePermiso } from '../utils/permisos.js';

function leerToken(req) {
  const [esquema, token] = (req.get('Authorization') ?? '').split(' ');
  return esquema === 'Bearer' && token ? token : null;
}

// 1) Verifica el JWT (Authorization: Bearer <token>) y que la sesión siga vigente en la base.
//    El rol se toma de MySQL, no del token: si un admin cambia el rol o desactiva la cuenta,
//    el cambio aplica en la siguiente petición (version_token invalida los tokens anteriores).
export async function verificarToken(req, res, next) {
  const token = leerToken(req);
  if (!token) {
    return next(ErrorApi.noAutorizado('Necesitas iniciar sesión: falta el token (Authorization: Bearer <token>).'));
  }

  let datos;
  try {
    datos = jwt.verify(token, config.jwt.secreto, { algorithms: ['HS256'], issuer: config.jwt.emisor });
  } catch (error) {
    const mensaje =
      error.name === 'TokenExpiredError' ? 'Tu sesión expiró. Inicia sesión de nuevo.' : 'El token no es válido.';
    return next(ErrorApi.noAutorizado(mensaje));
  }

  try {
    const usuario = await Usuario.datosDeSesion(Number(datos.sub));
    if (!usuario) return next(ErrorApi.noAutorizado('La cuenta de este token ya no existe.'));
    if (!usuario.activo) return next(ErrorApi.noAutorizado('Tu cuenta está desactivada. Contacta a un administrador.'));
    if (Number(datos.ver) !== usuario.version_token) {
      return next(ErrorApi.noAutorizado('Tu sesión ya no es válida (cerraste sesión o cambió tu acceso). Inicia sesión de nuevo.'));
    }
    req.usuario = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol };
    return next();
  } catch (error) {
    return next(error);
  }
}

// 2) Autorización por permiso. Uso: requierePermiso('recursos:eliminar')
export function requierePermiso(permiso) {
  return (req, res, next) => {
    if (!req.usuario) return next(ErrorApi.noAutorizado());
    if (!tienePermiso(req.usuario.rol, permiso)) {
      return next(ErrorApi.prohibido(`Tu rol (${req.usuario.rol}) no tiene permiso para esta acción (${permiso}).`));
    }
    return next();
  };
}

// 3) Frena ataques de fuerza bruta en el login: máximo de intentos FALLIDOS por IP en una ventana
export function limitarIntentos({ maximo = 5, ventanaMs = 15 * 60 * 1000 } = {}) {
  const intentos = new Map(); // ip -> { fallos, reinicio }

  return (req, res, next) => {
    const ahora = Date.now();
    const ip = req.ip;
    let registro = intentos.get(ip);

    if (!registro || registro.reinicio <= ahora) {
      registro = { fallos: 0, reinicio: ahora + ventanaMs };
      intentos.set(ip, registro);
    }

    if (registro.fallos >= maximo) {
      const segundos = Math.ceil((registro.reinicio - ahora) / 1000);
      res.set('Retry-After', String(segundos));
      return next(
        new ErrorApi(429, `Demasiados intentos fallidos. Espera ${Math.ceil(segundos / 60)} min e intenta de nuevo.`)
      );
    }

    // Al terminar la respuesta: un 401 suma un fallo, un login correcto limpia el contador
    res.on('finish', () => {
      if (res.statusCode === 401) registro.fallos += 1;
      else if (res.statusCode === 200) intentos.delete(ip);
    });

    return next();
  };
}

// 4) Para rutas públicas que cambian si hay sesión (por ejemplo, ?mios=true en el catálogo):
//    sin token sigue como visitante; con token, el token tiene que ser válido.
export function autenticacionOpcional(req, res, next) {
  if (!req.get('Authorization')) return next();
  return verificarToken(req, res, next);
}
