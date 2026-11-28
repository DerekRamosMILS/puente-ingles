// Inicio de sesión y registro de estudiantes.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useSesion } from '../sesion/SesionContext.jsx';
import { useAvisos } from '../componentes/Avisos.jsx';
import { Logo } from '../componentes/Diseno.jsx';
import { destinoTrasEntrar } from '../sesion/Protecciones.jsx';

function CampoPassword({ id, valor, alCambiar, autocompletar, error, ayuda }) {
  const [visible, setVisible] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);
  const descritoPor = [error && `${id}-error`, ayuda && `${id}-ayuda`, mayusculas && `${id}-mayus`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="campo">
      <label htmlFor={id}>Contraseña</label>
      <div className="campo__con-boton">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          onKeyUp={(e) => setMayusculas(e.getModifierState?.('CapsLock'))}
          autoComplete={autocompletar}
          maxLength={72}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={descritoPor}
        />
        <button type="button" className="campo__boton" onClick={() => setVisible((v) => !v)} aria-pressed={visible}>
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {ayuda && <p id={`${id}-ayuda`} className="ayuda-campo">{ayuda}</p>}
      {mayusculas && <p id={`${id}-mayus`} className="aviso-campo">Bloq Mayús está activado.</p>}
      {error && <p id={`${id}-error`} className="error-campo">{error}</p>}
    </div>
  );
}

function Marco({ titulo, subtitulo, children }) {
  return (
    <div className="acceso">
      <aside className="acceso__marca" aria-hidden="true">
        <Logo />
        <p className="acceso__lema">Cada palabra que aprendes es un tramo más del puente.</p>
        <ul>
          <li>Recursos gratuitos de A1 a C2</li>
          <li>Diccionario con pronunciación</li>
          <li>Tu vocabulario y favoritos, siempre contigo</li>
        </ul>
      </aside>
      <section className="acceso__formulario">
        <h1>{titulo}</h1>
        <p className="acceso__subtitulo">{subtitulo}</p>
        {children}
      </section>
    </div>
  );
}

export function Entrar() {
  const { iniciarSesion } = useSesion();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const usuario = await iniciarSesion(correo.trim(), password);
      avisar(`¡Hola, ${usuario.nombre.split(' ')[0]}!`);
      navegar(destinoTrasEntrar(usuario, ubicacion.state), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Marco titulo="Inicia sesión" subtitulo={ubicacion.state?.desde ? 'Necesitas una sesión para ver esa sección.' : 'Qué bueno verte de nuevo.'}>
      {error && (
        <p className="alerta alerta--error" role="alert">
          {error.message}
        </p>
      )}
      <form onSubmit={enviar} noValidate className="formulario">
        <div className="campo">
          <label htmlFor="correo">Correo</label>
          <input id="correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="username" required maxLength={120} aria-invalid={Boolean(error?.detalles?.correo)} />
          {error?.detalles?.correo && <p className="error-campo">{error.detalles.correo}</p>}
        </div>
        <CampoPassword id="password" valor={password} alCambiar={setPassword} autocompletar="current-password" error={error?.detalles?.password} />
        <button className="boton boton--ancho" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p className="acceso__cambio">
        ¿Aún no tienes cuenta? <Link to="/registro">Créala gratis</Link>
      </p>
    </Marco>
  );
}

export function Registro() {
  const { registrarse } = useSesion();
  const avisar = useAvisos();
  const navegar = useNavigate();
  const [datos, setDatos] = useState({ nombre: '', correo: '', password: '' });
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const cambiar = (campo) => (valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const fuerza = [datos.password.length >= 8, /\d/.test(datos.password), /[A-Za-z]/.test(datos.password), datos.password.length >= 12].filter(Boolean).length;

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await registrarse(datos.nombre.trim(), datos.correo.trim(), datos.password);
      avisar('¡Bienvenido a Puente! Tu cuenta está lista.');
      navegar('/diccionario', { replace: true, state: null });
    } catch (err) {
      setError(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Marco titulo="Crea tu cuenta" subtitulo="Gratis. Guarda recursos favoritos y arma tu vocabulario.">
      {error && !error.detalles && (
        <p className="alerta alerta--error" role="alert">
          {error.message}
        </p>
      )}
      <form onSubmit={enviar} noValidate className="formulario">
        <div className="campo">
          <label htmlFor="nombre">Nombre</label>
          <input id="nombre" value={datos.nombre} onChange={(e) => cambiar('nombre')(e.target.value)} autoComplete="name" required maxLength={80} aria-invalid={Boolean(error?.detalles?.nombre)} />
          {error?.detalles?.nombre && <p className="error-campo">{error.detalles.nombre}</p>}
        </div>
        <div className="campo">
          <label htmlFor="correo-registro">Correo</label>
          <input id="correo-registro" type="email" value={datos.correo} onChange={(e) => cambiar('correo')(e.target.value)} autoComplete="email" required maxLength={120} aria-invalid={Boolean(error?.detalles?.correo)} />
          {error?.detalles?.correo && <p className="error-campo">{error.detalles.correo}</p>}
        </div>
        <CampoPassword
          id="password-registro"
          valor={datos.password}
          alCambiar={cambiar('password')}
          autocompletar="new-password"
          ayuda="Mínimo 8 caracteres, con letras y números."
          error={error?.detalles?.password}
        />
        <div className={`medidor medidor--${fuerza}`} aria-hidden="true">
          <span />
        </div>
        <button className="boton boton--ancho" disabled={enviando}>
          {enviando ? 'Creando tu cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="acceso__cambio">
        ¿Ya tienes cuenta? <Link to="/entrar">Inicia sesión</Link>
      </p>
    </Marco>
  );
}
