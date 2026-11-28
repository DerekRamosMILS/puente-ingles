// Página principal: portada con estadísticas y catálogo con filtros, orden y paginación.
// Los filtros viven en la URL (?nivel=B1&pagina=2): se pueden compartir y el botón Atrás funciona.
import { SIN_SALTO } from '../componentes/Paginacion.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { aQuery } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { usarFavoritos } from '../componentes/usarFavoritos.js';
import { TarjetaRecurso } from '../componentes/Tarjetas.jsx';
import { Paginacion } from '../componentes/Paginacion.jsx';
import { Cargando, MensajeError, Vacio } from '../componentes/Estados.jsx';
import { NIVELES, HABILIDADES, TIPOS, ORDENES, grupoNivel } from '../componentes/catalogos.js';

const POR_PAGINA = 9;

function Resumen() {
  const { datos } = usarDatos('/recursos/estadisticas');
  const est = datos?.datos;
  const maximo = Math.max(1, ...(est?.porNivel ?? []).map((n) => n.total));
  return (
    <aside className="resumen-niveles" aria-labelledby="titulo-resumen">
      <p className="resumen-niveles__numero">{est?.total ?? '–'}</p>
      <h2 id="titulo-resumen" className="resumen-niveles__texto">recursos gratuitos en el catálogo</h2>
      <dl className="resumen-niveles__barras">
        {Object.keys(NIVELES).map((nivel) => {
          const total = est?.porNivel.find((n) => n.nivel === nivel)?.total ?? 0;
          return (
            <div key={nivel} className="barra-nivel">
              <dt>
                <Link to={`/?nivel=${nivel}`}>{nivel}</Link>
              </dt>
              <dd>
                <span className={`barra-nivel__relleno barra-nivel__relleno--${grupoNivel(nivel)}`} style={{ width: `${(total / maximo) * 100}%` }} />
                <span className="barra-nivel__total">{total}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </aside>
  );
}

function BuscadorRapido() {
  const [palabra, setPalabra] = useState('');
  const navegar = useNavigate();
  return (
    <form
      className="buscador-rapido"
      onSubmit={(e) => {
        e.preventDefault();
        if (palabra.trim()) navegar(`/diccionario/${encodeURIComponent(palabra.trim().toLowerCase())}`);
      }}
    >
      <label htmlFor="palabra-rapida">¿Qué significa…?</label>
      <div className="buscador-rapido__fila">
        <input id="palabra-rapida" value={palabra} onChange={(e) => setPalabra(e.target.value)} placeholder="Escribe una palabra en inglés, p. ej. though" autoComplete="off" />
        <button className="boton">Buscar</button>
      </div>
    </form>
  );
}

export function Inicio() {
  const [parametros, setParametros] = useSearchParams();
  const filtros = {
    nivel: parametros.get('nivel') ?? '',
    habilidad: parametros.get('habilidad') ?? '',
    tipo: parametros.get('tipo') ?? '',
    q: parametros.get('q') ?? '',
    orden: parametros.get('orden') ?? 'nivel',
    pagina: Number(parametros.get('pagina')) || 1,
  };
  const [texto, setTexto] = useState(filtros.q);
  useEffect(() => setTexto(filtros.q), [filtros.q]);

  const { datos, cargando, error, recargar } = usarDatos(`/recursos${aQuery({ ...filtros, limite: POR_PAGINA })}`);
  const favoritos = usarFavoritos();

  function cambiar(cambios) {
    const siguiente = { ...filtros, pagina: 1, ...cambios };
    if (siguiente.orden === 'nivel') delete siguiente.orden;
    if (siguiente.pagina === 1) delete siguiente.pagina;
    const consulta = aQuery(siguiente).slice(1);
    // Mismos filtros: solo se vuelve a consultar (navegar a la misma URL regresaría al inicio de la página)
    if (consulta === parametros.toString()) recargar();
    else setParametros(consulta, SIN_SALTO);
  }

  const hayFiltros = filtros.nivel || filtros.habilidad || filtros.tipo || filtros.q;

  return (
    <>
      <section className="contenedor portada">
        <div className="portada__texto">
          <p className="etiqueta-superior">Inglés sin costo · Villahermosa, Tabasco</p>
          <h1>
            Aprende inglés con recursos <em>gratuitos</em>, ordenados por nivel
          </h1>
          <p className="portada__lema">
            Cursos, podcasts, lecturas y ejercicios que no cuestan nada. Elige tu nivel del Marco Común Europeo, guarda tus favoritos y arma tu propio vocabulario con el diccionario.
          </p>
          <BuscadorRapido />
        </div>
        <Resumen />
      </section>

      <section className="contenedor catalogo" aria-labelledby="titulo-catalogo">
        <div className="catalogo__cabecera">
          <h2 id="titulo-catalogo">Catálogo</h2>
          {hayFiltros && (
            <button className="enlace-boton" onClick={() => setParametros('', SIN_SALTO)}>
              Quitar filtros
            </button>
          )}
        </div>

        <form
          className="filtros"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            cambiar({ q: texto.trim() });
          }}
        >
          <div className="campo filtros__busqueda">
            <label htmlFor="busqueda">Buscar</label>
            <input id="busqueda" type="search" maxLength={60} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="podcast, gramática, BBC…" />
          </div>
          <Selector id="nivel" etiqueta="Nivel" valor={filtros.nivel} opciones={NIVELES} todos="Todos los niveles" alCambiar={(v) => cambiar({ nivel: v })} />
          <Selector id="habilidad" etiqueta="Habilidad" valor={filtros.habilidad} opciones={HABILIDADES} todos="Todas" alCambiar={(v) => cambiar({ habilidad: v })} />
          <Selector id="tipo" etiqueta="Tipo" valor={filtros.tipo} opciones={TIPOS} todos="Todos" alCambiar={(v) => cambiar({ tipo: v })} />
          <Selector id="orden" etiqueta="Ordenar" valor={filtros.orden} opciones={ORDENES} alCambiar={(v) => cambiar({ orden: v })} />
          <button className="boton filtros__boton">Buscar</button>
        </form>

        {cargando && !datos && <Cargando texto="Buscando recursos…" />}
        {error && <MensajeError error={error} reintentar={recargar} />}
        {datos && (
          <>
            {datos.datos.length === 0 ? (
              <Vacio titulo="No hay recursos con esos filtros" texto="Prueba con otro nivel o quita la búsqueda." />
            ) : (
              <div className="rejilla">
                {datos.datos.map((r) => (
                  <TarjetaRecurso key={r.id} recurso={r} favoritos={favoritos} />
                ))}
              </div>
            )}
            <Paginacion paginacion={datos.paginacion} alCambiar={(pagina) => cambiar({ ...filtros, pagina })} nombre="recursos" />
          </>
        )}
      </section>
    </>
  );
}

function Selector({ id, etiqueta, valor, opciones, todos, alCambiar }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {todos && <option value="">{todos}</option>}
        {Object.entries(opciones).map(([clave, texto]) => (
          <option key={clave} value={clave}>
            {texto}
          </option>
        ))}
      </select>
    </div>
  );
}
