// Controlador de usuarios (sección de administración, solo admin).
import bcrypt from 'bcryptjs';
import { config } from '../config/env.js';
import { Usuario } from '../models/usuario.model.js';
import { ErrorApi } from '../utils/ErrorApi.js';
import { armarPaginacion } from '../utils/paginacion.js';

// GET /api/usuarios?rol=&q=&activo=&pagina=&limite=
export async function listarUsuarios(req, res) {
  const { datos, total } = await Usuario.listar(req.filtros, req.paginacion);
  res.json({ ok: true, datos, paginacion: armarPaginacion({ ...req.paginacion, total }) });
}

// POST /api/usuarios → crea editores, administradores o estudiantes
export async function crearUsuario(req, res) {
  const { nombre, correo, password, rol } = req.datosValidados;
  if (await Usuario.buscarPorCorreo(correo)) throw ErrorApi.conflicto('Ya existe un usuario con ese correo.');
  const passwordHash = await bcrypt.hash(password, config.bcryptRondas);
  const usuario = await Usuario.crear({ nombre, correo, passwordHash, rol });
  res.status(201).location(`/api/usuarios/${usuario.id}`).json({ ok: true, mensaje: 'Usuario creado.', datos: usuario });
}

// PATCH /api/usuarios/:id → { rol?, activo? }
export async function cambiarAcceso(req, res) {
  const id = req.params.id;
  const { rol, activo } = req.datosValidados;
  if (id === req.usuario.id) {
    // Como quien hace el cambio es un admin activo, esta regla también garantiza
    // que el sistema nunca se quede sin administradores
    throw ErrorApi.prohibido('No puedes cambiar tu propio rol ni desactivar tu cuenta (evita quedarte sin acceso).');
  }
  const usuario = await Usuario.buscarPorId(id);
  if (!usuario) throw ErrorApi.noEncontrado(`No existe un usuario con id ${id}.`);

  const actualizado = await Usuario.actualizarAcceso(id, { rol, activo });
  res.json({ ok: true, mensaje: 'Acceso actualizado. Sus sesiones abiertas se cerraron.', datos: actualizado });
}
