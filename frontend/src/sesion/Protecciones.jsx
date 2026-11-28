// Rutas protegidas del frontend (adaptadas del ejemplo de la IA, docs/ia/3-rutas-dinamicas.copilot.jsx).
// Cambios: espera a que termine de validarse la sesión antes de decidir (si no, al recargar la página
// mandaba al login a alguien que sí tenía sesión) y protege también por permiso, no solo por sesión.
// Ojo: esto solo decide qué se MUESTRA; quien protege los datos es la API (verificarToken + requierePermiso).
import { Navigate, Outlet, useLocation } from 'react-router';
import { useSesion } from './SesionContext.jsx';
import { Cargando } from '../componentes/Estados.jsx';

export function RequiereSesion() {
  const { usuario, cargando } = useSesion();
  const ubicacion = useLocation();
  if (cargando) return <Cargando texto="Revisando tu sesión…" />;
  if (!usuario) return <Navigate to="/entrar" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
  return <Outlet />;
}

export function RequierePermiso({ permiso }) {
  const { usuario, cargando, tienePermiso } = useSesion();
  const ubicacion = useLocation();
  if (cargando) return <Cargando texto="Revisando tus permisos…" />;
  if (!usuario) return <Navigate to="/entrar" replace state={{ desde: ubicacion.pathname }} />;
  if (!tienePermiso(permiso)) return <Navigate to="/sin-permiso" replace state={{ permiso }} />;
  return <Outlet />;
}

// A dónde ir después de entrar: a la página que pidió la sesión o, si no, a la sección de su rol
export function destinoTrasEntrar(usuario, estado) {
  return estado?.desde ?? (usuario.permisos?.includes('panel:ver') ? '/panel' : '/');
}

// Para /entrar y /registro: si ya hay sesión, no tiene caso mostrarlas.
// Usa el mismo destino que el formulario para que las dos redirecciones no compitan.
export function SoloVisitantes() {
  const { usuario, cargando } = useSesion();
  const ubicacion = useLocation();
  if (cargando) return <Cargando />;
  return usuario ? <Navigate to={destinoTrasEntrar(usuario, ubicacion.state)} replace /> : <Outlet />;
}
