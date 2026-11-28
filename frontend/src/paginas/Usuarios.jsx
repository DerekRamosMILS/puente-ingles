// Administración de usuarios (solo admin): búsqueda, filtros, paginación, roles y activación.
import { SIN_SALTO } from '../componentes/Paginacion.jsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, aQuery } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { Paginacion } from '../componentes/Paginacion.jsx';
import { Cargando, MensajeError } from '../componentes/Estados.jsx';
import { Confirmar } from '../componentes/Confirmar.jsx';
import { useAvisos } from '../componentes/Avisos.jsx';
import { useSesion } from '../sesion/SesionContext.jsx';
import { ROLES } from '../componentes/catalogos.js';

export function Usuarios() {
  const { usuario: yo } = useSesion();
  const avisar = useAvisos();
  const [parametros, setParametros] = useSearchParams();
  const filtros = { q: parametros.get('q') ?? '', rol: parametros.get('rol') ?? '', pagina: Number(parametros.get('pagina')) || 1 };
  const [texto, setTexto] = useState(filtros.q);
  const [cambio, setCambio] = useState(null); // { usuario, cuerpo, texto }
  const [creando, setCreando] = useState(false);
  const { datos, cargando, error, recargar } = usarDatos(`/usuarios${aQuery({ ...filtros, limite: 8 })}`);
  const cambiar = (c) => setParametros(aQuery({ ...filtros, pagina: 1, ...c }).slice(1), SIN_SALTO);

  async function aplicar() {
    try {
      const { mensaje } = await api(`/usuarios/${cambio.usuario.id}`, { metodo: 'PATCH', cuerpo: cambio.cuerpo });
      avisar(mensaje);
      recargar();
    } catch (e) {
      avisar(e.message, 'error');
    } finally {
      setCambio(null);
    }
  }

  return (
    <div className="contenedor">
      <header className="encabezado-pagina encabezado-pagina--con-accion">
        <div>
          <p className="etiqueta-superior">Administración</p>
          <h1>Usuarios y roles</h1>
          <p>Cambiar el rol o desactivar una cuenta cierra al instante las sesiones abiertas de esa persona.</p>
        </div>
        <button className="boton" onClick={() => setCreando((c) => !c)} aria-expanded={creando}>{creando ? 'Cerrar' : '+ Nuevo usuario'}</button>
      </header>

      {creando && <NuevoUsuario alCrear={() => { setCreando(false); recargar(); }} />}

      <form className="filtros" role="search" onSubmit={(e) => { e.preventDefault(); cambiar({ q: texto.trim() }); }}>
        <div className="campo filtros__busqueda"><label htmlFor="q-usuarios">Buscar por nombre o correo</label><input id="q-usuarios" type="search" value={texto} maxLength={60} onChange={(e) => setTexto(e.target.value)} /></div>
        <div className="campo"><label htmlFor="rol-filtro">Rol</label>
          <select id="rol-filtro" value={filtros.rol} onChange={(e) => cambiar({ rol: e.target.value })}><option value="">Todos</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <button className="boton filtros__boton">Buscar</button>
      </form>

      {cargando && !datos && <Cargando />}
      {error && <MensajeError error={error} reintentar={recargar} />}
      {datos && (
        <div className="tabla-envoltura">
          <table className="tabla">
            <caption className="visualmente-oculto">Usuarios</caption>
            <thead><tr><th scope="col">Persona</th><th scope="col">Rol</th><th scope="col">Actividad</th><th scope="col">Estado</th></tr></thead>
            <tbody>
              {datos.datos.map((u) => {
                const soyYo = u.id === yo.id;
                return (
                  <tr key={u.id} className={u.activo ? '' : 'es-inactivo'}>
                    <td data-etiqueta="Persona"><strong>{u.nombre}</strong>{soyYo && ' (tú)'}<span className="tabla__sub">{u.correo}</span></td>
                    <td data-etiqueta="Rol">
                      <label className="visualmente-oculto" htmlFor={`rol-${u.id}`}>Rol de {u.nombre}</label>
                      <select id={`rol-${u.id}`} value={u.rol} disabled={soyYo} onChange={(e) => setCambio({ usuario: u, cuerpo: { rol: e.target.value }, texto: `${u.nombre} pasará de ${ROLES[u.rol]} a ${ROLES[e.target.value]}. Sus sesiones abiertas se cerrarán.` })}>
                        {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td data-etiqueta="Actividad">{u.favoritos} favoritos · {u.palabras} palabras</td>
                    <td data-etiqueta="Estado">
                      <button className={`boton boton--chico ${u.activo ? 'boton--secundario' : ''}`} disabled={soyYo} onClick={() => setCambio({ usuario: u, cuerpo: { activo: !u.activo }, texto: u.activo ? `${u.nombre} no podrá iniciar sesión hasta que reactives su cuenta.` : `${u.nombre} podrá volver a iniciar sesión.` })}>
                        {u.activo ? 'Desactivar' : 'Reactivar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {datos && <Paginacion paginacion={datos.paginacion} alCambiar={(pagina) => cambiar({ ...filtros, pagina })} nombre="usuarios" />}
      <Confirmar abierto={Boolean(cambio)} titulo="¿Confirmas el cambio de acceso?" texto={cambio?.texto} textoAccion="Sí, cambiar" peligro={cambio?.cuerpo.activo === false} alConfirmar={aplicar} alCancelar={() => setCambio(null)} />
    </div>
  );
}

function NuevoUsuario({ alCrear }) {
  const avisar = useAvisos();
  const [datos, setDatos] = useState({ nombre: '', correo: '', password: '', rol: 'editor' });
  const [errores, setErrores] = useState({});
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));
  async function enviar(e) {
    e.preventDefault();
    setErrores({});
    try {
      const { mensaje } = await api('/usuarios', { metodo: 'POST', cuerpo: datos });
      avisar(mensaje);
      alCrear();
    } catch (err) {
      setErrores(err.detalles ?? {});
      avisar(err.message, 'error');
    }
  }
  return (
    <form className="formulario panel-tarjeta" onSubmit={enviar} noValidate>
      <h2>Nuevo usuario</h2>
      <div className="formulario__fila">
        <div className="campo"><label htmlFor="nu-nombre">Nombre</label><input id="nu-nombre" value={datos.nombre} onChange={set('nombre')} />{errores.nombre && <p className="error-campo">{errores.nombre}</p>}</div>
        <div className="campo"><label htmlFor="nu-correo">Correo</label><input id="nu-correo" type="email" value={datos.correo} onChange={set('correo')} />{errores.correo && <p className="error-campo">{errores.correo}</p>}</div>
      </div>
      <div className="formulario__fila">
        <div className="campo"><label htmlFor="nu-password">Contraseña temporal</label><input id="nu-password" type="password" autoComplete="new-password" value={datos.password} onChange={set('password')} />{errores.password && <p className="error-campo">{errores.password}</p>}</div>
        <div className="campo"><label htmlFor="nu-rol">Rol</label><select id="nu-rol" value={datos.rol} onChange={set('rol')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <div className="formulario__acciones"><button className="boton">Crear usuario</button></div>
    </form>
  );
}
