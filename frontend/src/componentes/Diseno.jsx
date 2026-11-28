// Estructura común de todas las páginas: barra de navegación, contenido y pie.
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router';
import { useSesion } from '../sesion/SesionContext.jsx';
import { ROLES } from './catalogos.js';

export function Logo() {
  return (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true" className="logo__icono">
      <path d="M4 30 Q20 6 36 30" strokeWidth="3.5" />
      <path d="M4 30h32" strokeWidth="3.5" />
      <path d="M12 30v-9M20 30v-12M28 30v-9" strokeWidth="2.6" />
    </svg>
  );
}

function Encabezado() {
  const { usuario, tienePermiso, cerrarSesion } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const ubicacion = useLocation();
  useEffect(() => setAbierto(false), [ubicacion.pathname]);

  const enlaces = [
    { a: '/', texto: 'Catálogo', fin: true },
    { a: '/diccionario', texto: 'Diccionario' },
    tienePermiso('favoritos:gestionar') && { a: '/favoritos', texto: 'Favoritos' },
    tienePermiso('vocabulario:gestionar') && { a: '/vocabulario', texto: 'Mi vocabulario' },
    tienePermiso('panel:ver') && { a: '/panel', texto: 'Panel editorial' },
    tienePermiso('usuarios:gestionar') && { a: '/admin/usuarios', texto: 'Usuarios' },
  ].filter(Boolean);

  return (
    <header className="barra">
      <div className="contenedor barra__contenido">
        <Link className="logo" to="/" aria-label="Puente, inicio">
          <Logo />
          Puente
        </Link>
        <button
          className="barra__menu"
          aria-expanded={abierto}
          aria-controls="navegacion"
          onClick={() => setAbierto((a) => !a)}
        >
          <span className="visualmente-oculto">Menú</span>
          <span className="hamburguesa" aria-hidden="true" />
        </button>
        <nav id="navegacion" className={`barra__nav${abierto ? ' es-abierto' : ''}`} aria-label="Principal">
          <ul className="barra__enlaces">
            {enlaces.map((e) => (
              <li key={e.a}>
                <NavLink to={e.a} end={e.fin} className="barra__enlace">
                  {e.texto}
                </NavLink>
              </li>
            ))}
          </ul>
          {usuario ? (
            <div className="barra__usuario">
              <Link to="/cuenta" className="chip-usuario" title="Mi cuenta">
                <span className="chip-usuario__inicial" aria-hidden="true">
                  {usuario.nombre[0]}
                </span>
                <span className="chip-usuario__nombre">{usuario.nombre.split(' ')[0]}</span>
                <span className={`insignia insignia--rol-${usuario.rol}`}>{ROLES[usuario.rol]}</span>
              </Link>
              <button className="boton boton--secundario boton--chico" onClick={cerrarSesion}>
                Salir
              </button>
            </div>
          ) : (
            <div className="barra__usuario">
              <Link className="boton boton--secundario boton--chico" to="/entrar">
                Iniciar sesión
              </Link>
              <Link className="boton boton--chico" to="/registro">
                Crear cuenta
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

function Pie() {
  return (
    <footer className="pie">
      <div className="contenedor pie__contenido">
        <p>
          <strong>Puente</strong> · Recursos gratuitos para aprender inglés en Villahermosa, Tabasco y donde estés.
        </p>
        <p className="pie__fuentes">
          Diccionario: <a href="https://dictionaryapi.dev" target="_blank" rel="noreferrer">Free Dictionary API</a> (Wiktionary, CC BY-SA) ·
          Traducción: <a href="https://mymemory.translated.net" target="_blank" rel="noreferrer">MyMemory</a>
        </p>
        <p className="pie__fuentes">Desarrollo Full Stack · Universidad Tecmilenio · Derek Joan Ramos del Ángel</p>
      </div>
    </footer>
  );
}

export function Diseno() {
  const navegacion = useNavigation();
  return (
    <>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <Encabezado />
      {navegacion.state === 'loading' && <div className="barra-progreso" aria-hidden="true" />}
      <main id="contenido" className="principal">
        <Outlet />
      </main>
      <Pie />
      <ScrollRestoration />
    </>
  );
}
