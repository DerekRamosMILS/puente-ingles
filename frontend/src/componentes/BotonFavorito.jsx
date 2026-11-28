// Corazón para guardar o quitar un recurso de favoritos (solo con sesión).
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/cliente.js';
import { useAvisos } from './Avisos.jsx';

export function BotonFavorito({ recursoId, favoritos }) {
  const avisar = useAvisos();
  const [enviando, setEnviando] = useState(false);
  if (!favoritos.disponible) {
    return (
      <Link className="favorito" to="/entrar" aria-label="Inicia sesión para guardar en favoritos" title="Inicia sesión para guardar">
        <Corazon />
      </Link>
    );
  }
  const guardado = favoritos.ids.has(recursoId);
  async function alternar() {
    setEnviando(true);
    try {
      await api(`/favoritos/${recursoId}`, { metodo: guardado ? 'DELETE' : 'POST' });
      favoritos.cambiar(recursoId, !guardado);
      avisar(guardado ? 'Quitado de tus favoritos.' : 'Guardado en tus favoritos.');
    } catch (error) {
      avisar(error.message, 'error');
    } finally {
      setEnviando(false);
    }
  }
  return (
    <button
      className={`favorito${guardado ? ' es-guardado' : ''}`}
      onClick={alternar}
      disabled={enviando}
      aria-pressed={guardado}
      aria-label={guardado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      title={guardado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
    >
      <Corazon />
    </button>
  );
}

function Corazon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20s-7-4.4-9.2-8.6C1.2 8.2 3 4.8 6.4 4.5c2-.2 3.6.9 4.6 2.4 1-1.5 2.6-2.6 4.6-2.4 3.4.3 5.2 3.7 3.6 6.9C19 15.6 12 20 12 20z" />
    </svg>
  );
}
