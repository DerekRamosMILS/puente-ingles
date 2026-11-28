// Diálogo de confirmación accesible (usa <dialog> nativo: atrapa el foco y cierra con Esc).
import { useEffect, useRef } from 'react';

export function Confirmar({ abierto, titulo, texto, textoAccion = 'Confirmar', peligro = false, alConfirmar, alCancelar }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialogo = ref.current;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className="dialogo" onCancel={alCancelar} aria-labelledby="dialogo-titulo">
      <h2 id="dialogo-titulo">{titulo}</h2>
      <p>{texto}</p>
      <div className="dialogo__acciones">
        <button className="boton boton--secundario" onClick={alCancelar} autoFocus>
          Cancelar
        </button>
        <button className={`boton${peligro ? ' boton--peligro' : ''}`} onClick={alConfirmar}>
          {textoAccion}
        </button>
      </div>
    </dialog>
  );
}
