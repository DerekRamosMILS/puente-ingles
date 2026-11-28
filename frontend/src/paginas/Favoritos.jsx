// Mis favoritos: recursos guardados, con paginación (sección de estudiante).
import { SIN_SALTO } from '../componentes/Paginacion.jsx';
import { useSearchParams } from 'react-router';
import { usarDatos } from '../componentes/usarDatos.js';
import { usarFavoritos } from '../componentes/usarFavoritos.js';
import { TarjetaRecurso } from '../componentes/Tarjetas.jsx';
import { Paginacion } from '../componentes/Paginacion.jsx';
import { Cargando, MensajeError, Vacio } from '../componentes/Estados.jsx';

export function Favoritos() {
  const [parametros, setParametros] = useSearchParams();
  const pagina = Number(parametros.get('pagina')) || 1;
  const favoritos = usarFavoritos();
  const { datos, cargando, error, recargar } = usarDatos(`/favoritos?pagina=${pagina}&limite=9`);
  // Si se quita un favorito desde aquí, la tarjeta desaparece al recargar la lista
  const visibles = datos?.datos.filter((r) => favoritos.ids.size === 0 || favoritos.ids.has(r.id)) ?? [];

  return (
    <div className="contenedor">
      <header className="encabezado-pagina">
        <p className="etiqueta-superior">Tu espacio</p>
        <h1>Mis favoritos</h1>
        <p>Los recursos que guardaste para volver a ellos.</p>
      </header>
      {cargando && !datos && <Cargando />}
      {error && <MensajeError error={error} reintentar={recargar} />}
      {datos && (
        <>
          {visibles.length === 0 ? (
            <Vacio titulo="Aún no guardas recursos" texto="Toca el corazón de cualquier recurso del catálogo para guardarlo aquí." accion={{ a: '/', texto: 'Explorar el catálogo' }} />
          ) : (
            <div className="rejilla">
              {visibles.map((r) => (
                <TarjetaRecurso key={r.id} recurso={r} favoritos={favoritos} />
              ))}
            </div>
          )}
          <Paginacion paginacion={datos.paginacion} alCambiar={(p) => setParametros(`pagina=${p}`, SIN_SALTO)} nombre="favoritos" />
        </>
      )}
    </div>
  );
}
