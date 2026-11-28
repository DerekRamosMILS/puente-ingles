// Panel editorial (editor y admin): tabla de recursos con filtros, paginación y acciones según el rol.
import { SIN_SALTO } from '../componentes/Paginacion.jsx';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, aQuery } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { Paginacion } from '../componentes/Paginacion.jsx';
import { Cargando, MensajeError, Vacio } from '../componentes/Estados.jsx';
import { Confirmar } from '../componentes/Confirmar.jsx';
import { InsigniaNivel } from '../componentes/Tarjetas.jsx';
import { useAvisos } from '../componentes/Avisos.jsx';
import { useSesion } from '../sesion/SesionContext.jsx';
import { HABILIDADES, TIPOS, NIVELES } from '../componentes/catalogos.js';

export function Panel() {
  const { usuario, tienePermiso } = useSesion();
  const avisar = useAvisos();
  const [parametros, setParametros] = useSearchParams();
  const puedeVerTodo = tienePermiso('recursos:editar-cualquiera');
  const filtros = {
    mios: puedeVerTodo ? parametros.get('mios') === 'true' : true,
    q: parametros.get('q') ?? '',
    nivel: parametros.get('nivel') ?? '',
    orden: 'recientes',
    pagina: Number(parametros.get('pagina')) || 1,
  };
  const [texto, setTexto] = useState(filtros.q);
  const [porBorrar, setPorBorrar] = useState(null);
  const { datos, cargando, error, recargar } = usarDatos(`/recursos${aQuery({ ...filtros, limite: 8 })}`);
  const estadisticas = usarDatos('/recursos/estadisticas');

  const cambiar = (cambios) => setParametros(aQuery({ ...filtros, orden: undefined, pagina: 1, ...cambios, mios: puedeVerTodo ? (cambios.mios ?? filtros.mios) : undefined }).slice(1), SIN_SALTO);

  async function eliminar() {
    try {
      const { mensaje } = await api(`/recursos/${porBorrar.id}`, { metodo: 'DELETE' });
      avisar(mensaje);
      recargar();
      estadisticas.recargar();
    } catch (e) {
      avisar(e.message, 'error');
    } finally {
      setPorBorrar(null);
    }
  }

  const est = estadisticas.datos?.datos;
  return (
    <div className="contenedor panel">
      <header className="encabezado-pagina encabezado-pagina--con-accion">
        <div>
          <p className="etiqueta-superior">Panel editorial · {puedeVerTodo ? 'Administración' : 'Edición'}</p>
          <h1>Recursos del catálogo</h1>
          <p>{puedeVerTodo ? 'Puedes editar y eliminar cualquier recurso.' : 'Puedes agregar recursos y editar los que tú agregaste.'}</p>
        </div>
        <Link className="boton" to="/panel/recursos/nuevo">
          + Nuevo recurso
        </Link>
      </header>

      {est && (
        <dl className="indicadores">
          <div><dt>En el catálogo</dt><dd>{est.total}</dd></div>
          <div><dt>Habilidad más cubierta</dt><dd>{HABILIDADES[est.porHabilidad[0]?.habilidad] ?? '–'}</dd></div>
          <div><dt>Nivel con menos recursos</dt><dd>{[...est.porNivel].sort((a, b) => a.total - b.total)[0]?.nivel ?? '–'}</dd></div>
          {datos && filtros.mios && <div><dt>Agregados por ti</dt><dd>{datos.paginacion.total}</dd></div>}
        </dl>
      )}

      <form className="filtros" role="search" onSubmit={(e) => { e.preventDefault(); cambiar({ q: texto.trim() }); }}>
        <div className="campo filtros__busqueda">
          <label htmlFor="q-panel">Buscar</label>
          <input id="q-panel" type="search" value={texto} maxLength={60} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="nivel-panel">Nivel</label>
          <select id="nivel-panel" value={filtros.nivel} onChange={(e) => cambiar({ nivel: e.target.value })}>
            <option value="">Todos</option>
            {Object.keys(NIVELES).map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>
        {puedeVerTodo && (
          <label className="casilla">
            <input type="checkbox" checked={filtros.mios} onChange={(e) => cambiar({ mios: e.target.checked })} /> Solo los míos
          </label>
        )}
        <button className="boton filtros__boton">Buscar</button>
      </form>

      {cargando && !datos && <Cargando />}
      {error && <MensajeError error={error} reintentar={recargar} />}
      {datos && (datos.datos.length === 0 ? (
        <Vacio titulo="No hay recursos aquí" texto={filtros.mios ? 'Todavía no agregas recursos.' : 'Prueba con otra búsqueda.'} accion={{ a: '/panel/recursos/nuevo', texto: 'Agregar un recurso' }} />
      ) : (
        <div className="tabla-envoltura">
          <table className="tabla">
            <caption className="visualmente-oculto">Recursos, página {datos.paginacion.pagina}</caption>
            <thead>
              <tr><th scope="col">Recurso</th><th scope="col">Nivel</th><th scope="col">Tipo</th><th scope="col">Agregó</th><th scope="col"><span className="visualmente-oculto">Acciones</span></th></tr>
            </thead>
            <tbody>
              {datos.datos.map((r) => {
                const puedeEditar = puedeVerTodo || r.creado_por === usuario.id;
                return (
                  <tr key={r.id}>
                    <td data-etiqueta="Recurso"><Link to={`/recursos/${r.id}`}>{r.titulo}</Link><span className="tabla__sub">{HABILIDADES[r.habilidad]}</span></td>
                    <td data-etiqueta="Nivel"><InsigniaNivel nivel={r.nivel} /></td>
                    <td data-etiqueta="Tipo">{TIPOS[r.tipo]}</td>
                    <td data-etiqueta="Agregó">{r.creado_por === usuario.id ? 'Tú' : r.autor ?? '—'}</td>
                    <td className="tabla__acciones">
                      {puedeEditar ? <Link className="boton boton--secundario boton--chico" to={`/panel/recursos/${r.id}/editar`}>Editar</Link> : <span className="tabla__sub">Solo lectura</span>}
                      {tienePermiso('recursos:eliminar') && <button className="boton boton--peligro-suave boton--chico" onClick={() => setPorBorrar(r)}>Eliminar</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      {datos && <Paginacion paginacion={datos.paginacion} alCambiar={(pagina) => cambiar({ ...filtros, pagina })} nombre="recursos" />}

      <Confirmar abierto={Boolean(porBorrar)} titulo="¿Eliminar este recurso?" texto={`“${porBorrar?.titulo}” se borrará del catálogo y de los favoritos de quienes lo guardaron. No se puede deshacer.`} textoAccion="Eliminar" peligro alConfirmar={eliminar} alCancelar={() => setPorBorrar(null)} />
    </div>
  );
}
