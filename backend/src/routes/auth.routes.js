// Rutas de autenticación → /api/auth
import { Router } from 'express';
import { registrarEstudiante, iniciarSesion, obtenerPerfil, cerrarSesion } from '../controllers/auth.controller.js';
import { verificarToken, limitarIntentos } from '../middleware/auth.middleware.js';
import { validarLogin, validarRegistroPublico } from '../middleware/validacion.middleware.js';
import { limiteRegistro } from '../middleware/seguridad.middleware.js';

const router = Router();

router.post('/registro', limiteRegistro, validarRegistroPublico, registrarEstudiante);
router.post('/login', limitarIntentos(), validarLogin, iniciarSesion);
router.get('/perfil', verificarToken, obtenerPerfil);
router.post('/logout', verificarToken, cerrarSesion);

export default router;
