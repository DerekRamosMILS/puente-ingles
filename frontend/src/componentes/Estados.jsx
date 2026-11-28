// Estados de pantalla reutilizables: cargando, error y vacío.
import { Link } from 'react-router';

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="estado" role="status">
      <span className="girador" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

export function MensajeError({ error, reintentar }) {
  return (
    <div className="estado estado--error" role="alert">
      <p className="estado__titulo">Algo salió mal</p>
      <p>{error?.message ?? 'No se pudo cargar la información.'}</p>
      {reintentar && (
        <button className="boton boton--secundario" onClick={reintentar}>
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

export function Vacio({ titulo, texto, accion }) {
  return (
    <div className="estado estado--vacio">
      <svg viewBox="0 0 64 40" aria-hidden="true" className="estado__puente">
        <path d="M4 34 Q32 2 60 34M4 34h56M18 34V22M32 34V16M46 34V22" />
      </svg>
      <p className="estado__titulo">{titulo}</p>
      {texto && <p>{texto}</p>}
      {accion && (
        <Link className="boton" to={accion.a}>
          {accion.texto}
        </Link>
      )}
    </div>
  );
}
