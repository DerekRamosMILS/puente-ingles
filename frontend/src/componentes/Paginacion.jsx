// Controles de paginación: usan los metadatos que manda la API (pagina, totalPaginas, hayAnterior…)
export function Paginacion({ paginacion, alCambiar, nombre = 'resultados' }) {
  if (!paginacion || paginacion.total === 0) return null;
  const { pagina, totalPaginas, total, limite, hayAnterior, haySiguiente } = paginacion;
  const desde = (pagina - 1) * limite + 1;
  const hasta = Math.min(pagina * limite, total);

  // Números visibles: primera, última y las vecinas de la actual
  const numeros = [...new Set([1, pagina - 1, pagina, pagina + 1, totalPaginas])].filter((n) => n >= 1 && n <= totalPaginas);

  return (
    <nav className="paginacion" aria-label={`Paginación de ${nombre}`}>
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
