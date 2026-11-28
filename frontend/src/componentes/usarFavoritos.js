// Conjunto de ids favoritos del usuario (para pintar el corazón en cada tarjeta).
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/cliente.js';
import { useSesion } from '../sesion/SesionContext.jsx';

export function usarFavoritos() {
  const { usuario, tienePermiso } = useSesion();
  const disponible = Boolean(usuario) && tienePermiso('favoritos:gestionar');
  const [ids, setIds] = useState(new Set());

  useEffect(() => {
    if (!disponible) return setIds(new Set());
    api('/favoritos/ids')
      .then(({ datos }) => setIds(new Set(datos)))
      .catch(() => {});
  }, [disponible]);

  const cambiar = useCallback((id, guardado) => {
    setIds((actual) => {
      const nuevo = new Set(actual);
      if (guardado) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });
  }, []);

  return { disponible, ids, cambiar };
}
