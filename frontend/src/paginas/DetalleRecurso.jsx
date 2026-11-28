// Ruta dinámica /recursos/:id. El loader trae el recurso ANTES de mostrar la página
// (adaptado del ejemplo de la IA: valida el id, usa el cliente de la API y el formato { ok, datos }).
import { Link, useLoaderData } from 'react-router';
import { api } from '../api/cliente.js';
import { usarDatos } from '../componentes/usarDatos.js';
import { usarFavoritos } from '../componentes/usarFavoritos.js';
import { BotonFavorito } from '../componentes/BotonFavorito.jsx';
import { InsigniaNivel, TarjetaRecurso } from '../componentes/Tarjetas.jsx';
import { HABILIDADES, TIPOS } from '../componentes/catalogos.js';
import { useSesion } from '../sesion/SesionContext.jsx';

export async function cargarRecurso({ params }) {
  // Un id que no es número ni siquiera se pide a la API
  if (!/^\d+$/.test(params.id)) throw new Response('Recurso no encontrado', { status: 404 });
  try {
    const { datos } = await api(`/recursos/${params.id}`);
    return datos;
  } catch (error) {
    throw new Response(error.message, { status: error.estado || 500 });
  }
}

export function DetalleRecurso() {
  const recurso = useLoaderData();
  const favoritos = usarFavoritos();
  const { usuario, tienePermiso } = useSesion();
  const relacionados = usarDatos(`/recursos?nivel=${recurso.nivel}&habilidad=${recurso.habilidad}&limite=4`);
  const puedeEditar = tienePermiso('recursos:editar-cualquiera') || (tienePermiso('recursos:editar') && recurso.creado_por === usuario?.id);
  const otros = relacionados.datos?.datos.filter((r) => r.id !== recurso.id).slice(0, 3) ?? [];

  return (
    <article className="contenedor detalle">
      <nav className="migas" aria-label="Ruta">
        <Link to="/">Catálogo</Link> <span aria-hidden="true">/</span> <Link to={`/?nivel=${recurso.nivel}`}>{recurso.nivel}</Link>{' '}
        <span aria-hidden="true">/</span> <span>{recurso.titulo}</span>
      </nav>
      <header className="detalle__cabecera">
        <div className="detalle__insignias">
          <InsigniaNivel nivel={recurso.nivel} completo />
          <span className="insignia insignia--suave">{TIPOS[recurso.tipo]}</span>
          <span className="insignia insignia--suave">{HABILIDADES[recurso.habilidad]}</span>
        </div>
        <h1>{recurso.titulo}</h1>
        <p className="detalle__descripcion">{recurso.descripcion}</p>
      </header>

      <dl className="ficha">
        <div>
          <dt>Duración sugerida</dt>
          <dd>{recurso.duracion_min ? `${recurso.duracion_min} minutos por sesión` : 'A tu ritmo'}</dd>
        </div>
        <div>
          <dt>¿Pide cuenta?</dt>
          <dd>{recurso.requiere_cuenta ? 'Sí, una cuenta gratuita' : 'No, entras directo'}</dd>
        </div>
        <div>
          <dt>Agregado por</dt>
          <dd>{recurso.autor ?? 'Equipo de Puente'}</dd>
        </div>
      </dl>

      <div className="detalle__acciones">
        <a className="boton boton--grande" href={recurso.url} target="_blank" rel="noopener noreferrer">
          Ir al recurso ↗
        </a>
        <div className="detalle__favorito">
          <BotonFavorito recursoId={recurso.id} favoritos={favoritos} />
          <span>{favoritos.ids.has(recurso.id) ? 'En tus favoritos' : 'Guardar'}</span>
        </div>
        {puedeEditar && (
          <Link className="boton boton--secundario" to={`/panel/recursos/${recurso.id}/editar`}>
            Editar
          </Link>
        )}
      </div>

      {otros.length > 0 && (
        <section className="relacionados" aria-labelledby="titulo-relacionados">
          <h2 id="titulo-relacionados">También para {recurso.nivel} · {HABILIDADES[recurso.habilidad].toLowerCase()}</h2>
          <div className="rejilla">
            {otros.map((r) => (
              <TarjetaRecurso key={r.id} recurso={r} favoritos={favoritos} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
