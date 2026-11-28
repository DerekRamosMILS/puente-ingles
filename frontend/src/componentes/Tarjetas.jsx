// Tarjeta de recurso del catálogo e insignias reutilizables.
import { Link } from 'react-router';
import { NIVELES, HABILIDADES, TIPOS, grupoNivel } from './catalogos.js';
import { BotonFavorito } from './BotonFavorito.jsx';

export function InsigniaNivel({ nivel, completo = false }) {
  return <span className={`insignia insignia--nivel-${grupoNivel(nivel)}`}>{completo ? NIVELES[nivel] : nivel}</span>;
}

export function TarjetaRecurso({ recurso, favoritos }) {
  return (
    <article className="tarjeta">
      <div className="tarjeta__cabecera">
        <InsigniaNivel nivel={recurso.nivel} />
        <span className="insignia insignia--suave">{TIPOS[recurso.tipo]}</span>
        {favoritos && <BotonFavorito recursoId={recurso.id} favoritos={favoritos} />}
      </div>
      <h3 className="tarjeta__titulo">
        <Link to={`/recursos/${recurso.id}`} className="tarjeta__enlace">
          {recurso.titulo}
        </Link>
      </h3>
      <p className="tarjeta__texto">{recurso.descripcion}</p>
      <p className="tarjeta__pie">
        <span>{HABILIDADES[recurso.habilidad]}</span>
        {recurso.duracion_min && <span>· {recurso.duracion_min} min</span>}
        {recurso.requiere_cuenta && <span>· Pide cuenta gratuita</span>}
      </p>
    </article>
  );
}
