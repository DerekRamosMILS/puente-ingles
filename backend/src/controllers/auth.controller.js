// Controlador de autenticación: registro de estudiantes, login, perfil y cierre de sesión.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { Usuario } from '../models/usuario.model.js';
import { ErrorApi } from '../utils/ErrorApi.js';
import { permisosDe } from '../utils/permisos.js';

// Hash de relleno: si el correo no existe se compara igual contra algo,
// así la respuesta tarda lo mismo y no revela qué correos están registrados.
const HASH_DE_RELLENO = bcrypt.hashSync('contraseña-de-relleno', config.bcryptRondas);

// El token lleva el id (sub), nombre, rol y la versión vigente (ver).
// El servidor vuelve a consultar rol y versión en cada petición (ver verificarToken).
export function generarToken(usuario) {
  return jwt.sign({ nombre: usuario.nombre, rol: usuario.rol, ver: usuario.version_token ?? 0 }, config.jwt.secreto, {
    subject: String(usuario.id),
    expiresIn: config.jwt.expiraEn,
    issuer: config.jwt.emisor,
    algorithm: 'HS256',
  });
}

function respuestaDeSesion(usuario) {
  const { password_hash, version_token, ...publico } = usuario;
  const token = generarToken(usuario);
  return {
    token,
    tipo: 'Bearer',
    expiraEn: new Date(jwt.decode(token).exp * 1000).toISOString(),
    usuario: { ...publico, permisos: permisosDe(usuario.rol) },
  };
}

// POST /api/auth/registro  (público) → cuenta de estudiante y sesión iniciada
export async function registrarEstudiante(req, res) {
  const { nombre, correo, password } = req.datosValidados;
  if (await Usuario.buscarPorCorreo(correo)) throw ErrorApi.conflicto('Ya existe una cuenta con ese correo.');

  const passwordHash = await bcrypt.hash(password, config.bcryptRondas);
  const usuario = await Usuario.crear({ nombre, correo, passwordHash, rol: 'estudiante' });
  res.status(201).json({ ok: true, mensaje: 'Cuenta creada. ¡Bienvenido a Puente!', datos: respuestaDeSesion({ ...usuario, version_token: 0 }) });
}

// POST /api/auth/login  (público)
export async function iniciarSesion(req, res) {
  const { correo, password } = req.datosValidados;
  const usuario = await Usuario.buscarPorCorreo(correo);
  const coincide = await bcrypt.compare(password, usuario?.password_hash ?? HASH_DE_RELLENO);

  if (!usuario || !coincide) throw ErrorApi.noAutorizado('Correo o contraseña incorrectos.');
  if (!usuario.activo) throw ErrorApi.noAutorizado('Tu cuenta está desactivada. Contacta a un administrador.');

  res.json({ ok: true, datos: respuestaDeSesion(usuario) });
}

// GET /api/auth/perfil  (requiere token) → datos y permisos vigentes
export async function obtenerPerfil(req, res) {
  const usuario = await Usuario.buscarPorId(req.usuario.id);
  res.json({ ok: true, datos: { ...usuario, permisos: permisosDe(usuario.rol) } });
}

// POST /api/auth/logout  (requiere token) → el token deja de servir aunque no haya expirado
export async function cerrarSesion(req, res) {
  await Usuario.invalidarTokens(req.usuario.id);
  res.json({ ok: true, mensaje: 'Sesión cerrada.' });
}
