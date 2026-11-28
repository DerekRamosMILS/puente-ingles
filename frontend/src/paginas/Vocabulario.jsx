// Mi vocabulario: palabras guardadas desde el diccionario (CRUD propio) y modo práctica con tarjetas.
import { SIN_SALTO } from '../componentes/Paginacion.jsx';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, aQuery } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { Paginacion } from '../componentes/Paginacion.jsx';
import { Cargando, MensajeError, Vacio } from '../componentes/Estados.jsx';
import { Confirmar } from '../componentes/Confirmar.jsx';
import { useAvisos } from '../componentes/Avisos.jsx';
import { CATEGORIAS } from '../componentes/catalogos.js';

export function Vocabulario() {
  const [parametros, setParametros] = useSearchParams();
  const pagina = Number(parametros.get('pagina')) || 1;
  const q = parametros.get('q') ?? '';
  const [texto, setTexto] = useState(q);
  const [practicando, setPracticando] = useState(false);
  const [porBorrar, setPorBorrar] = useState(null);
  const avisar = useAvisos();
  const { datos, cargando, error, recargar } = usarDatos(`/vocabulario${aQuery({ q, pagina, limite: 8 })}`);

  async function borrar() {
    try {
      await api(`/vocabulario/${porBorrar.id}`, { metodo: 'DELETE' });
      avisar(`“${porBorrar.palabra}” salió de tu vocabulario.`);
      recargar();
    } catch (e) {
      avisar(e.message, 'error');
    } finally {
      setPorBorrar(null);
    }
  }

  const palabras = datos?.datos ?? [];
  return (
    <div className="contenedor">
      <header className="encabezado-pagina encabezado-pagina--con-accion">
        <div>
          <p className="etiqueta-superior">Tu espacio</p>
          <h1>Mi vocabulario</h1>
          <p>Palabras que guardaste desde el diccionario, con su significado, pronunciación y tus notas.</p>
        </div>
        {palabras.length > 0 && (
          <button className="boton" onClick={() => setPracticando((p) => !p)} aria-pressed={practicando}>
            {practicando ? 'Volver a la lista' : '▶ Practicar con tarjetas'}
          </button>
        )}
      </header>

      {!practicando && (
        <form
          className="filtros filtros--simple"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setParametros(aQuery({ q: texto.trim() }).slice(1), SIN_SALTO);
          }}
        >
          <div className="campo filtros__busqueda">
            <label htmlFor="buscar-palabra">Buscar en mi vocabulario</label>
            <input id="buscar-palabra" type="search" maxLength={40} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="palabra, traducción o nota" />
          </div>
          <button className="boton filtros__boton">Buscar</button>
        </form>
      )}

      {cargando && !datos && <Cargando />}
      {error && <MensajeError error={error} reintentar={recargar} />}
      {datos && palabras.length === 0 && (
        <Vacio
          titulo={q ? 'Ninguna palabra coincide' : 'Tu vocabulario está vacío'}
          texto={q ? 'Prueba con otra búsqueda.' : 'Busca una palabra en el diccionario y guárdala para repasarla aquí.'}
          accion={{ a: '/diccionario', texto: 'Ir al diccionario' }}
        />
      )}
      {datos && palabras.length > 0 && (practicando ? <Practica palabras={palabras} /> : (
        <ul className="lista-palabras">
          {palabras.map((p) => (
            <FilaPalabra key={p.id} palabra={p} alBorrar={() => setPorBorrar(p)} alGuardar={recargar} />
          ))}
        </ul>
      ))}
      {datos && !practicando && (
        <Paginacion paginacion={datos.paginacion} alCambiar={(n) => setParametros(aQuery({ q, pagina: n }).slice(1), SIN_SALTO)} nombre="palabras" />
      )}

      <Confirmar
        abierto={Boolean(porBorrar)}
        titulo="¿Quitar esta palabra?"
        texto={`“${porBorrar?.palabra}” y tu nota se borrarán de tu vocabulario.`}
        textoAccion="Quitar"
        peligro
        alConfirmar={borrar}
        alCancelar={() => setPorBorrar(null)}
      />
    </div>
  );
}

function FilaPalabra({ palabra, alBorrar, alGuardar }) {
  const avisar = useAvisos();
  const [editando, setEditando] = useState(false);
  const [nota, setNota] = useState(palabra.nota ?? '');
  async function guardarNota(e) {
    e.preventDefault();
    try {
      await api(`/vocabulario/${palabra.id}`, { metodo: 'PUT', cuerpo: { nota } });
      avisar('Nota guardada.');
      setEditando(false);
      alGuardar();
    } catch (error) {
      avisar(error.message, 'error');
    }
  }
  return (
    <li className="palabra">
      <div className="palabra__principal">
        <p className="palabra__termino">
          <Link to={`/diccionario/${encodeURIComponent(palabra.palabra)}`}>{palabra.palabra}</Link>
          {palabra.fonetica && <span className="palabra__fonetica">{palabra.fonetica}</span>}
          {palabra.audio_url && <BotonAudio url={palabra.audio_url} palabra={palabra.palabra} />}
        </p>
        {palabra.traduccion && <p className="palabra__traduccion">{palabra.traduccion}</p>}
        <p className="palabra__definicion">
          <em>{CATEGORIAS[palabra.categoria] ?? palabra.categoria}.</em> {palabra.definicion}
        </p>
        {palabra.ejemplo && <p className="significado__ejemplo">“{palabra.ejemplo}”</p>}
        {editando ? (
          <form className="palabra__nota-form" onSubmit={guardarNota}>
            <label htmlFor={`nota-${palabra.id}`} className="visualmente-oculto">Nota</label>
            <input id={`nota-${palabra.id}`} value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} autoFocus />
            <button className="boton boton--chico">Guardar</button>
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => setEditando(false)}>Cancelar</button>
          </form>
        ) : (
          palabra.nota && <p className="palabra__nota">📝 {palabra.nota}</p>
        )}
      </div>
      <div className="palabra__acciones">
        <button className="boton boton--secundario boton--chico" onClick={() => setEditando((v) => !v)}>
          {palabra.nota ? 'Editar nota' : 'Agregar nota'}
        </button>
        <button className="boton boton--peligro-suave boton--chico" onClick={alBorrar}>
          Quitar
        </button>
      </div>
    </li>
  );
}

function BotonAudio({ url, palabra }) {
  return (
    <button className="boton-audio boton-audio--chico" onClick={() => new Audio(url).play().catch(() => {})} aria-label={`Escuchar ${palabra}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
      </svg>
    </button>
  );
}

// Modo práctica: tarjetas que se voltean (palabra → significado). Teclado: Espacio voltea, flechas cambian.
function Practica({ palabras }) {
  const [indice, setIndice] = useState(0);
  const [volteada, setVolteada] = useState(false);
  const actual = palabras[indice];
  const mover = (paso) => {
    setVolteada(false);
    setIndice((i) => (i + paso + palabras.length) % palabras.length);
  };
  useEffect(() => {
    const tecla = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') mover(1);
      if (e.key === 'ArrowLeft') mover(-1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });
  return (
    <section className="practica" aria-label="Práctica con tarjetas">
      <p className="practica__contador">
        Tarjeta {indice + 1} de {palabras.length}
      </p>
      <button className={`tarjeta-practica${volteada ? ' es-volteada' : ''}`} onClick={() => setVolteada((v) => !v)} aria-live="polite">
        <span className="tarjeta-practica__cara tarjeta-practica__frente">
          <span className="tarjeta-practica__palabra">{actual.palabra}</span>
          {actual.fonetica && <span className="palabra__fonetica">{actual.fonetica}</span>}
          <span className="tarjeta-practica__ayuda">¿Qué significa? Toca para ver</span>
        </span>
        <span className="tarjeta-practica__cara tarjeta-practica__reverso">
          {actual.traduccion && <span className="tarjeta-practica__traduccion">{actual.traduccion}</span>}
          <span>{actual.definicion}</span>
          {actual.ejemplo && <span className="significado__ejemplo">“{actual.ejemplo}”</span>}
        </span>
      </button>
      <div className="practica__controles">
        <button className="boton boton--secundario" onClick={() => mover(-1)}>← Anterior</button>
        {actual.audio_url && <BotonAudio url={actual.audio_url} palabra={actual.palabra} />}
        <button className="boton" onClick={() => mover(1)}>Siguiente →</button>
      </div>
    </section>
  );
}
