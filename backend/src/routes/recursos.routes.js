// Rutas del CRUD de recursos → /api/recursos
// Lectura: pública.  Crear y editar: editor o admin.  Eliminar: solo admin.
import { Router } from 'express';
import {
  listarRecursos,
  obtenerRecurso,
  obtenerEstadisticas,
  crearRecurso,
  actualizarRecurso,
  eliminarRecurso,
} from '../controllers/recursos.controller.js';
import { verificarToken, requierePermiso, autenticacionOpcional } from '../middleware/auth.middleware.js';
import { validarFiltrosRecursos, validarId, validarRecurso } from '../middleware/validacion.middleware.js';

const router = Router();

router.get('/', autenticacionOpcional, validarFiltrosRecursos, listarRecursos);
router.get('/estadisticas', obtenerEstadisticas);
router.get('/:id', validarId(), obtenerRecurso);
router.post('/', verificarToken, requierePermiso('recursos:crear'), validarRecurso, crearRecurso);
router.put('/:id', verificarToken, requierePermiso('recursos:editar'), validarId(), validarRecurso, actualizarRecurso);
router.delete('/:id', verificarToken, requierePermiso('recursos:eliminar'), validarId(), eliminarRecurso);

export default router;
