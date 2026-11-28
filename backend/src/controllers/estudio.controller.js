// Controladores de la sección de estudio: favoritos, diccionario (API externa) y vocabulario.
import { Favorito } from '../models/favorito.model.js';
import { Recurso } from '../models/recurso.model.js';
import { Vocabulario } from '../models/vocabulario.model.js';
import { buscarPalabra } from '../services/diccionario.service.js';
import { ErrorApi } from '../utils/ErrorApi.js';
import { armarPaginacion } from '../utils/paginacion.js';

// ---------- Favoritos ----------
export async function listarFavoritos(req, res) {
  const { datos, total } = await Favorito.listar(req.usuario.id, req.paginacion);
  res.json({ ok: true, datos, paginacion: armarPaginacion({ ...req.paginacion, total }) });
}

export async function idsFavoritos(req, res) {
  res.json({ ok: true, datos: await Favorito.ids(req.usuario.id) });
}

export async function agregarFavorito(req, res) {
  const recursoId = req.params.recursoId;
  if (!(await Recurso.obtenerPorId(recursoId))) throw ErrorApi.noEncontrado(`No existe un recurso con id ${recursoId}.`);
  const nuevo = await Favorito.agregar(req.usuario.id, recursoId);
  res.status(nuevo ? 201 : 200).json({ ok: true, mensaje: nuevo ? 'Guardado en favoritos.' : 'Ya estaba en favoritos.' });
}

export async function quitarFavorito(req, res) {
  const quitado = await Favorito.quitar(req.usuario.id, req.params.recursoId);
  if (!quitado) throw ErrorApi.noEncontrado('Ese recurso no está en tus favoritos.');
  res.json({ ok: true, mensaje: 'Quitado de favoritos.' });
}

// ---------- Diccionario (API externa) ----------
// GET /api/diccionario/:palabra  (público)
export async function consultarDiccionario(req, res) {
  const resultado = await buscarPalabra(req.params.palabra);
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ ok: true, datos: resultado });
}

// ---------- Vocabulario personal ----------
export async function listarVocabulario(req, res) {
  const { datos, total } = await Vocabulario.listar(req.usuario.id, req.filtros, req.paginacion);
  res.json({ ok: true, datos, paginacion: armarPaginacion({ ...req.paginacion, total }) });
}

// POST /api/vocabulario { palabra, nota? }
// El servidor vuelve a consultar el diccionario (con caché): así lo que se guarda viene de la
// API externa y no de lo que mande el cliente, que podría estar alterado.
export async function guardarPalabra(req, res) {
  const { palabra, nota } = req.datosValidados;
  const entrada = await buscarPalabra(palabra);
  const primera = entrada.significados[0];
  const conEjemplo = entrada.significados.flatMap((s) => s.definiciones).find((d) => d.ejemplo);
  const guardada = await Vocabulario.crear(req.usuario.id, {
    palabra: entrada.palabra,
    fonetica: entrada.fonetica,
    categoria: primera.categoria,
    definicion: primera.definiciones[0].definicion,
    ejemplo: conEjemplo?.ejemplo ?? null,
    traduccion: entrada.traduccion,
    audio_url: entrada.audio,
    nota,
  });
  res.status(201).location(`/api/vocabulario/${guardada.id}`).json({ ok: true, mensaje: 'Palabra guardada.', datos: guardada });
}

export async function actualizarNota(req, res) {
  const actualizada = await Vocabulario.actualizarNota(req.usuario.id, req.params.id, req.datosValidados.nota);
  if (!actualizada) throw ErrorApi.noEncontrado('No encontramos esa palabra en tu vocabulario.');
  res.json({ ok: true, mensaje: 'Nota actualizada.', datos: actualizada });
}

export async function eliminarPalabra(req, res) {
  // Si la palabra es de otra persona, el WHERE usuario_id = ? no la encuentra: 404 (no se revela que existe)
  const eliminada = await Vocabulario.eliminar(req.usuario.id, req.params.id);
  if (!eliminada) throw ErrorApi.noEncontrado('No encontramos esa palabra en tu vocabulario.');
  res.json({ ok: true, mensaje: 'Palabra eliminada.' });
}
