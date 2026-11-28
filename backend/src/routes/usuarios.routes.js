// Rutas de administración de usuarios → /api/usuarios (todas exigen el permiso usuarios:gestionar)
import { Router } from 'express';
import { listarUsuarios, crearUsuario, cambiarAcceso } from '../controllers/usuarios.controller.js';
import { verificarToken, requierePermiso } from '../middleware/auth.middleware.js';
import {
  validarFiltrosUsuarios,
  validarUsuarioNuevo,
  validarId,
  validarCambioAcceso,
} from '../middleware/validacion.middleware.js';

const router = Router();
router.use(verificarToken, requierePermiso('usuarios:gestionar'));

router.get('/', validarFiltrosUsuarios, listarUsuarios);
router.post('/', validarUsuarioNuevo, crearUsuario);
router.patch('/:id', validarId(), validarCambioAcceso, cambiarAcceso);

export default router;
