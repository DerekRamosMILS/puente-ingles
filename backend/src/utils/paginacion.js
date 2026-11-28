// Paginación por desplazamiento (LIMIT/OFFSET).
// Adaptada del ejemplo que dio GitHub Copilot (docs/ia/1-paginacion.copilot.js);
// los cambios y su porqué están en docs/ia/README.md.

const ENTERO = /^\d{1,6}$/;

// Lee ?pagina=&limite= del query string. Devuelve { pagina, limite, offset } o { errores }.
// A diferencia del ejemplo de la IA, un valor mal escrito NO se cambia en silencio por el
// valor por defecto (parseInt('2abc') daba 2 y '0' || 10 daba 10): se responde 400.
export function leerPaginacion(query, { limitePorDefecto = 12, limiteMaximo = 50 } = {}) {
  const errores = {};
  let pagina = 1;
  let limite = limitePorDefecto;

  if (query.pagina !== undefined) {
    if (!ENTERO.test(String(query.pagina)) || Number(query.pagina) < 1) errores.pagina = 'La página debe ser un entero mayor o igual a 1.';
    else pagina = Number(query.pagina);
  }
  if (query.limite !== undefined) {
    if (!ENTERO.test(String(query.limite)) || Number(query.limite) < 1 || Number(query.limite) > limiteMaximo)
      errores.limite = `El límite debe ser un entero de 1 a ${limiteMaximo}.`;
    else limite = Number(query.limite);
  }

  if (Object.keys(errores).length) return { errores };
  return { pagina, limite, offset: (pagina - 1) * limite };
}

// Metadatos que acompañan a cada página. totalPaginas es al menos 1 para que
// "página 1 de 1" tenga sentido aunque no haya resultados.
export function armarPaginacion({ pagina, limite, total }) {
  const totalPaginas = Math.max(1, Math.ceil(total / limite));
  return {
    pagina,
    limite,
    total,
    totalPaginas,
    hayAnterior: pagina > 1,
    haySiguiente: pagina < totalPaginas,
  };
}
