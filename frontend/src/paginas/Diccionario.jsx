// Diccionario (API externa a través del backend): /diccionario y /diccionario/:palabra
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { Cargando } from '../componentes/Estados.jsx';
import { CATEGORIAS } from '../componentes/catalogos.js';
import { useSesion } from '../sesion/SesionContext.jsx';
import { useAvisos } from '../componentes/Avisos.jsx';

const SUGERENCIAS = ['though', 'schedule', 'enough', 'serendipity', 'challenge', 'awkward', 'meanwhile', 'achieve'];
const PALABRA_VALIDA = /^[a-z]+(?:[ '-][a-z]+)*$/;

export function Diccionario() {
  const { palabra } = useParams();
  const navegar = useNavigate();
  const [texto, setTexto] = useState(palabra ?? '');
  const [aviso, setAviso] = useState('');
  useEffect(() => setTexto(palabra ?? ''), [palabra]);

  const valida = palabra && PALABRA_VALIDA.test(palabra);
  const { datos, cargando, error } = usarDatos(valida ? `/diccionario/${encodeURIComponent(palabra)}` : null, { activo: Boolean(valida) });

  function buscar(e) {
    e.preventDefault();
    const limpia = texto.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!PALABRA_VALIDA.test(limpia) || limpia.length > 40) {
      setAviso('Escribe una palabra en inglés: solo letras (sin números ni símbolos).');
      return;
    }
    setAviso('');
    navegar(`/diccionario/${encodeURIComponent(limpia)}`);
  }

  return (
    <div className="contenedor diccionario">
      <header className="encabezado-pagina">
        <p className="etiqueta-superior">Diccionario inglés · español</p>
        <h1>¿Qué significa?</h1>
        <p>Definiciones en inglés sencillo, pronunciación con audio, ejemplos y traducción al español.</p>
      </header>

      <form className="buscador-grande" onSubmit={buscar} role="search">
        <label htmlFor="palabra" className="visualmente-oculto">
          Palabra en inglés
        </label>
        <input
          id="palabra"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribe una palabra en inglés…"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          aria-invalid={Boolean(aviso)}
          aria-describedby={aviso ? 'aviso-palabra' : undefined}
        />
        <button className="boton">Buscar</button>
      </form>
      {aviso && (
        <p id="aviso-palabra" className="error-campo">
          {aviso}
        </p>
      )}

      {!palabra && (
        <div className="sugerencias">
          <p>Prueba con:</p>
          {SUGERENCIAS.map((s) => (
            <Link key={s} to={`/diccionario/${s}`} className="chip">
              {s}
            </Link>
          ))}
        </div>
      )}

      {palabra && !valida && <p className="estado estado--error">“{palabra}” no es una palabra que podamos buscar.</p>}
      {cargando && <Cargando texto={`Buscando “${palabra}”…`} />}
      {error && (
        <div className="estado estado--error" role="alert">
          <p className="estado__titulo">{error.estado === 404 ? 'No la encontramos' : 'El diccionario no respondió'}</p>
          <p>{error.message}</p>
          {error.estado === 404 && (
            <div className="sugerencias">
              {SUGERENCIAS.slice(0, 4).map((s) => (
                <Link key={s} to={`/diccionario/${s}`} className="chip">
                  {s}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
      {datos && !cargando && <Resultado entrada={datos.datos} />}
    </div>
  );
}

function Resultado({ entrada }) {
  const audio = useRef(null);
  return (
    <article className="entrada" aria-labelledby="palabra-titulo">
      <header className="entrada__cabecera">
        <div>
          <h2 id="palabra-titulo" className="entrada__palabra">
            {entrada.palabra}
          </h2>
          <p className="entrada__fonetica">
            {entrada.fonetica ?? (!entrada.audio && 'Pronunciación no disponible para esta palabra')}
            {entrada.audio && (
              <>
                <button className="boton-audio" onClick={() => audio.current?.play()} aria-label={`Escuchar la pronunciación de ${entrada.palabra}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
                  </svg>
                  Escuchar
                </button>
                <audio ref={audio} src={entrada.audio} preload="none" />
              </>
            )}
          </p>
        </div>
        {entrada.traduccion && (
          <p className="entrada__traduccion">
            <span>En español</span> {entrada.traduccion}
          </p>
        )}
      </header>

      {entrada.significados.map((s, i) => (
        <section key={i} className="significado">
          <h3 className="significado__categoria">
            {s.categoria} <span>({CATEGORIAS[s.categoria] ?? s.categoria})</span>
          </h3>
          <ol>
            {s.definiciones.map((d, j) => (
              <li key={j}>
                <p>{d.definicion}</p>
                {d.ejemplo && <p className="significado__ejemplo">“{d.ejemplo}”</p>}
              </li>
            ))}
          </ol>
          {s.sinonimos.length > 0 && (
            <p className="significado__sinonimos">
              Sinónimos:{' '}
              {s.sinonimos.map((sin) => (
                <Link key={sin} to={`/diccionario/${encodeURIComponent(sin.toLowerCase())}`} className="chip chip--chico">
                  {sin}
                </Link>
              ))}
            </p>
          )}
        </section>
      ))}

      <GuardarPalabra palabra={entrada.palabra} />
      <p className="entrada__fuente">
        Datos: {entrada.proveedor ?? 'Free Dictionary API'}
        {entrada.fuente && (
          <>
            {' '}· fuente:{' '}
            <a href={entrada.fuente} target="_blank" rel="noreferrer">
              Wiktionary
            </a>
          </>
        )}
        {entrada.licencia && ` · ${entrada.licencia}`}
        {entrada.desdeCache && ' · respuesta guardada en caché'}
      </p>
    </article>
  );
}

function GuardarPalabra({ palabra }) {
  const { usuario, tienePermiso } = useSesion();
  const avisar = useAvisos();
  const [nota, setNota] = useState('');
  const [estado, setEstado] = useState('libre'); // libre | enviando | guardada
  useEffect(() => setEstado('libre'), [palabra]);

  if (!usuario || !tienePermiso('vocabulario:gestionar')) {
    return (
      <div className="guardar-palabra guardar-palabra--invitacion">
        <p>
          <strong>¿Quieres recordarla?</strong> Crea una cuenta gratis y guárdala en tu vocabulario para repasarla con tarjetas.
        </p>
        <Link className="boton" to="/registro">
          Crear cuenta
        </Link>
      </div>
    );
  }

  async function guardar(e) {
    e.preventDefault();
    setEstado('enviando');
    try {
      await api('/vocabulario', { metodo: 'POST', cuerpo: { palabra, nota } });
      setEstado('guardada');
      avisar(`“${palabra}” se guardó en tu vocabulario.`);
    } catch (error) {
      setEstado(error.estado === 409 ? 'guardada' : 'libre');
      avisar(error.estado === 409 ? 'Esa palabra ya estaba en tu vocabulario.' : error.message, error.estado === 409 ? 'exito' : 'error');
    }
  }

  if (estado === 'guardada') {
    return (
      <div className="guardar-palabra guardar-palabra--lista">
        <p>✓ Está en tu vocabulario.</p>
        <Link to="/vocabulario">Ver mi vocabulario →</Link>
      </div>
    );
  }
  return (
    <form className="guardar-palabra" onSubmit={guardar}>
      <label htmlFor="nota">Guárdala con una nota (opcional)</label>
      <div className="guardar-palabra__fila">
        <input id="nota" value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} placeholder="p. ej. la escuché en un podcast" />
        <button className="boton" disabled={estado === 'enviando'}>
          {estado === 'enviando' ? 'Guardando…' : 'Guardar en mi vocabulario'}
        </button>
      </div>
    </form>
  );
}
