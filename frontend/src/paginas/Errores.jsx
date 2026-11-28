// Páginas de error: 404, sin permiso (403) y error de una ruta (por ejemplo, el loader falló).
import { Link, isRouteErrorResponse, useLocation, useRouteError } from 'react-router';

function Pagina({ codigo, titulo, texto }) {
  return (
    <div className="contenedor pagina-error">
      <p className="pagina-error__codigo" aria-hidden="true">{codigo}</p>
      <h1>{titulo}</h1>
      <p>{texto}</p>
      <div className="pagina-error__acciones">
        <Link className="boton" to="/">Ir al catálogo</Link>
        <Link className="boton boton--secundario" to="/diccionario">Abrir el diccionario</Link>
      </div>
    </div>
  );
}

export function NoEncontrado() {
  return <Pagina codigo="404" titulo="Este puente no lleva a ningún lado" texto="La página que buscas no existe o cambió de lugar." />;
}

export function SinPermiso() {
  const { state } = useLocation();
  return (
    <Pagina
      codigo="403"
      titulo="Esta sección no es para tu rol"
      texto={`Tu cuenta no tiene el permiso necesario${state?.permiso ? ` (${state.permiso})` : ''}. Si crees que es un error, pide acceso a un administrador.`}
    />
  );
}

export function ErrorRuta() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <Pagina codigo="404" titulo="No encontramos ese recurso" texto="Puede que lo hayan eliminado del catálogo o que el enlace esté mal escrito." />;
  }
  return <Pagina codigo="!" titulo="Algo salió mal" texto={isRouteErrorResponse(error) ? error.data : 'Ocurrió un error inesperado. Intenta recargar la página.'} />;
}
