// Hook para cargar datos de la API con estado de carga/error y cancelación al cambiar de ruta.
// Al recargar (otra página o filtro) conserva los datos anteriores hasta que llegan los nuevos:
// así la página no se encoge y no se pierde la posición del scroll.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/cliente.js';

export function usarDatos(ruta, { activo = true } = {}) {
  const [estado, setEstado] = useState({ datos: null, cargando: activo, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!activo || !ruta) return undefined;
    const control = new AbortController();
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    api(ruta, { señal: control.signal })
      .then((respuesta) => setEstado({ datos: respuesta, cargando: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setEstado({ datos: null, cargando: false, error });
      });
    return () => control.abort();
  }, [ruta, activo, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { ...estado, recargar };
}
