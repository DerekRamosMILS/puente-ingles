// Controlador de recursos: el CRUD completo con filtros, orden y paginación.
// Recibe datos ya validados por los middlewares y responde en JSON.
import { Recurso } from '../models/recurso.model.js';
import { ErrorApi } from '../utils/ErrorApi.js';
import { armarPaginacion } from '../utils/paginacion.js';
import { tienePermiso } from '../utils/permisos.js';

async function buscarOFallar(id) {
  const recurso = await Recurso.obtenerPorId(id);
  if (!recurso) throw ErrorApi.noEncontrado(`No existe un recurso con id ${id}.`);
  return recurso;
}

// READ (lista)  GET /api/recursos?nivel=&habilidad=&tipo=&q=&orden=&mios=&pagina=&limite=
export async function listarRecursos(req, res) {
  const { mios, ...filtros } = req.filtros;
  if (mios) {
    if (!req.usuario) throw ErrorApi.noAutorizado('Inicia sesión para ver tus recursos.');
    filtros.autorId = req.usuario.id;
  }
  const { datos, total } = await Recurso.listar(filtros, req.paginacion);
  res.json({ ok: true, datos, paginacion: armarPaginacion({ ...req.paginacion, total }) });
}

// READ (uno)  GET /api/recursos/:id
export async function obtenerRecurso(req, res) {
  res.json({ ok: true, datos: await buscarOFallar(req.params.id) });
}

// READ (resumen)  GET /api/recursos/estadisticas
export async function obtenerEstadisticas(req, res) {
  res.json({ ok: true, datos: await Recurso.estadisticas() });
}

// CREATE  POST /api/recursos  (editor o admin)
export async function crearRecurso(req, res) {
  const recurso = await Recurso.crear(req.datosValidados, req.usuario.id);
  res
    .status(201)
    .location(`/api/recursos/${recurso.id}`)
    .json({ ok: true, mensaje: 'Recurso creado.', datos: recurso });
}

// UPDATE  PUT /api/recursos/:id  (el editor solo edita lo que él creó; el admin, todo)
export async function actualizarRecurso(req, res) {
  const recurso = await buscarOFallar(req.params.id);
  const esAutor = recurso.creado_por === req.usuario.id;
  if (!esAutor && !tienePermiso(req.usuario.rol, 'recursos:editar-cualquiera')) {
    throw ErrorApi.prohibido('Solo puedes editar los recursos que tú agregaste. Pide el cambio a un administrador.');
  }
  const actualizado = await Recurso.actualizar(req.params.id, req.datosValidados);
  res.json({ ok: true, mensaje: 'Recurso actualizado.', datos: actualizado });
}

// DELETE  DELETE /api/recursos/:id  (solo admin)
export async function eliminarRecurso(req, res) {
  const recurso = await buscarOFallar(req.params.id);
  await Recurso.eliminar(req.params.id);
  res.json({ ok: true, mensaje: `Recurso "${recurso.titulo}" eliminado.`, datos: { id: recurso.id } });
}
