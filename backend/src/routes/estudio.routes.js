// Rutas de estudio: diccionario (público, API externa), favoritos y vocabulario (con sesión).
import { Router } from 'express';
import {
  listarFavoritos,
  idsFavoritos,
  agregarFavorito,
  quitarFavorito,
  consultarDiccionario,
  listarVocabulario,
  guardarPalabra,
  actualizarNota,
  eliminarPalabra,
} from '../controllers/estudio.controller.js';
import { verificarToken, requierePermiso } from '../middleware/auth.middleware.js';
import {
  validarId,
  validarPaginacion,
  validarPalabra,
  validarPalabraNueva,
  validarNota,
  validarBusquedaVocabulario,
} from '../middleware/validacion.middleware.js';
import { limiteDiccionario } from '../middleware/seguridad.middleware.js';

export const diccionarioRoutes = Router();
diccionarioRoutes.get('/:palabra', limiteDiccionario, validarPalabra, consultarDiccionario);

export const favoritosRoutes = Router();
favoritosRoutes.use(verificarToken, requierePermiso('favoritos:gestionar'));
favoritosRoutes.get('/', validarPaginacion({ limitePorDefecto: 12 }), listarFavoritos);
favoritosRoutes.get('/ids', idsFavoritos);
favoritosRoutes.post('/:recursoId', validarId('recursoId'), agregarFavorito);
favoritosRoutes.delete('/:recursoId', validarId('recursoId'), quitarFavorito);

export const vocabularioRoutes = Router();
vocabularioRoutes.use(verificarToken, requierePermiso('vocabulario:gestionar'));
vocabularioRoutes.get('/', validarBusquedaVocabulario, validarPaginacion({ limitePorDefecto: 12 }), listarVocabulario);
vocabularioRoutes.post('/', limiteDiccionario, validarPalabraNueva, guardarPalabra);
vocabularioRoutes.put('/:id', validarId(), validarNota, actualizarNota);
vocabularioRoutes.delete('/:id', validarId(), eliminarPalabra);
