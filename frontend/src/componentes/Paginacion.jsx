import { useRef } from 'react';

// Cambiar filtros o página modifica el query string; sin esto React Router regresaría al inicio de la página
export const SIN_SALTO = { preventScrollReset: true };

// Controles de paginación: usan los metadatos que manda la API (pagina, totalPaginas, hayAnterior…)
export function Paginacion({ paginacion, alCambiar: cambiarPagina, nombre = 'resultados' }) {
  const nav = useRef(null);
  if (!paginacion || paginacion.total === 0) return null;
  // Al cambiar de página se sube al inicio de la lista (la sección que la contiene), no al de la página
  const alCambiar = (n) => {
    cambiarPagina(n);
    const seccion = nav.current?.closest('section, main');
    requestAnimationFrame(() => seccion?.scrollIntoView({ block: 'start' }));
  };
  const { pagina, totalPaginas, total, limite, hayAnterior, haySiguiente } = paginacion;
  const desde = (pagina - 1) * limite + 1;
  const hasta = Math.min(pagina * limite, total);

  // Números visibles: primera, última y las vecinas de la actual
  const numeros = [...new Set([1, pagina - 1, pagina, pagina + 1, totalPaginas])].filter((n) => n >= 1 && n <= totalPaginas);

  return (
    <nav ref={nav} className="paginacion" aria-label={`Paginación de ${nombre}`}>
      <p className="paginacion__resumen">
        {desde}–{hasta} de {total} {nombre}
      </p>
      <div className="paginacion__botones">
        <button className="boton boton--secundario boton--chico" disabled={!hayAnterior} onClick={() => alCambiar(pagina - 1)}>
          ← Anterior
        </button>
        {numeros.map((n, i) => (
          <span key={n} className="paginacion__grupo">
            {i > 0 && n - numeros[i - 1] > 1 && <span className="paginacion__salto">…</span>}
            <button
              className={`paginacion__numero${n === pagina ? ' es-actual' : ''}`}
              aria-current={n === pagina ? 'page' : undefined}
              aria-label={`Página ${n}`}
              onClick={() => alCambiar(n)}
            >
              {n}
            </button>
          </span>
        ))}
        <button className="boton boton--secundario boton--chico" disabled={!haySiguiente} onClick={() => alCambiar(pagina + 1)}>
          Siguiente →
        </button>
      </div>
    </nav>
  );
}
