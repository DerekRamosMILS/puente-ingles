// Mi cuenta: datos de la sesión y qué puede hacer cada rol.
import { Link } from 'react-router';
import { useSesion } from '../sesion/SesionContext.jsx';
import { ROLES } from '../componentes/catalogos.js';

const DESCRIPCION_PERMISOS = {
  'favoritos:gestionar': ['Guardar recursos favoritos', '/favoritos'],
  'vocabulario:gestionar': ['Armar tu vocabulario desde el diccionario', '/vocabulario'],
  'panel:ver': ['Entrar al panel editorial', '/panel'],
  'recursos:crear': ['Agregar recursos al catálogo', '/panel/recursos/nuevo'],
  'recursos:editar': ['Editar los recursos que agregaste', '/panel'],
  'recursos:editar-cualquiera': ['Editar cualquier recurso', '/panel'],
  'recursos:eliminar': ['Eliminar recursos', '/panel'],
  'usuarios:gestionar': ['Administrar usuarios y roles', '/admin/usuarios'],
};

export function Cuenta() {
  const { usuario, expiraEn, cerrarSesion } = useSesion();
  const hora = new Date(expiraEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="contenedor cuenta">
      <header className="encabezado-pagina">
        <p className="etiqueta-superior">Mi cuenta</p>
        <h1>{usuario.nombre}</h1>
        <p>
          {usuario.correo} · <span className={`insignia insignia--rol-${usuario.rol}`}>{ROLES[usuario.rol]}</span>
        </p>
      </header>
      <div className="cuenta__rejilla">
        <section className="panel-tarjeta">
          <h2>Lo que puedes hacer</h2>
          <ul className="lista-permisos">
            {usuario.permisos.map((p) => (
              <li key={p}>
                <Link to={DESCRIPCION_PERMISOS[p][1]}>{DESCRIPCION_PERMISOS[p][0]}</Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel-tarjeta">
          <h2>Tu sesión</h2>
          <p>
            Por seguridad, tu sesión se cierra sola a las <strong>{hora}</strong>. Si cierras sesión ahora, el acceso deja de servir en todos tus dispositivos.
          </p>
          <button className="boton boton--secundario" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </section>
      </div>
    </div>
  );
}
