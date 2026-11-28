// Crear (/panel/recursos/nuevo) o editar (/panel/recursos/:id/editar) un recurso.
// En edición, el loader trae el recurso; los errores de validación del servidor se muestran por campo.
import { useState } from 'react';
import { Link, useLoaderData, useNavigate } from 'react-router';
import { api } from '../api/cliente.js';
import { useAvisos } from '../componentes/Avisos.jsx';
import { useSesion } from '../sesion/SesionContext.jsx';
import { NIVELES, HABILIDADES, TIPOS } from '../componentes/catalogos.js';

const VACIO = { titulo: '', descripcion: '', url: 'https://', tipo: 'curso', nivel: 'A1', habilidad: 'vocabulario', duracion_min: '', requiere_cuenta: false };

export function FormularioRecurso() {
  const existente = useLoaderData();
  const { usuario, tienePermiso } = useSesion();
  const navegar = useNavigate();
  const avisar = useAvisos();
  const [datos, setDatos] = useState(existente ? { ...VACIO, ...existente, duracion_min: existente.duracion_min ?? '' } : VACIO);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const ajeno = existente && existente.creado_por !== usuario.id && !tienePermiso('recursos:editar-cualquiera');

  const campo = (nombre) => ({
    id: nombre,
    name: nombre,
    value: datos[nombre],
    onChange: (e) => setDatos((d) => ({ ...d, [nombre]: e.target.value })),
    'aria-invalid': Boolean(errores[nombre]),
    'aria-describedby': errores[nombre] ? `${nombre}-error` : undefined,
  });
  const CampoError = ({ nombre }) => (errores[nombre] ? <p id={`${nombre}-error`} className="error-campo">{errores[nombre]}</p> : null);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setErrores({});
    const cuerpo = { ...datos, duracion_min: datos.duracion_min === '' ? null : Number(datos.duracion_min) };
    for (const extra of ['id', 'creado_por', 'creado_en', 'actualizado_en', 'autor']) delete cuerpo[extra];
    try {
      const { datos: guardado, mensaje } = await api(existente ? `/recursos/${existente.id}` : '/recursos', { metodo: existente ? 'PUT' : 'POST', cuerpo });
      avisar(mensaje);
      navegar(`/recursos/${guardado.id}`);
    } catch (err) {
      if (err.detalles) setErrores(err.detalles);
      avisar(err.message, 'error');
    } finally {
      setEnviando(false);
    }
  }

  if (ajeno) {
    return (
      <div className="contenedor estado estado--error">
        <p className="estado__titulo">Este recurso no es tuyo</p>
        <p>Solo puedes editar los recursos que tú agregaste. Pide el cambio a un administrador.</p>
        <Link className="boton" to="/panel">Volver al panel</Link>
      </div>
    );
  }

  return (
    <div className="contenedor contenedor--angosto">
      <header className="encabezado-pagina">
        <p className="etiqueta-superior"><Link to="/panel">← Panel editorial</Link></p>
        <h1>{existente ? 'Editar recurso' : 'Nuevo recurso'}</h1>
      </header>
      <form className="formulario panel-tarjeta" onSubmit={enviar} noValidate>
        <div className="campo"><label htmlFor="titulo">Título</label><input {...campo('titulo')} maxLength={120} required /><CampoError nombre="titulo" /></div>
        <div className="campo"><label htmlFor="descripcion">Descripción</label><textarea {...campo('descripcion')} rows={4} maxLength={500} required /><p className="ayuda-campo">{datos.descripcion.length}/500 · Explica qué ofrece y para quién es.</p><CampoError nombre="descripcion" /></div>
        <div className="campo"><label htmlFor="url">Enlace</label><input {...campo('url')} type="url" maxLength={255} required /><CampoError nombre="url" /></div>
        <div className="formulario__fila">
          <div className="campo"><label htmlFor="nivel">Nivel</label><select {...campo('nivel')}>{Object.entries(NIVELES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><CampoError nombre="nivel" /></div>
          <div className="campo"><label htmlFor="habilidad">Habilidad</label><select {...campo('habilidad')}>{Object.entries(HABILIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><CampoError nombre="habilidad" /></div>
          <div className="campo"><label htmlFor="tipo">Tipo</label><select {...campo('tipo')}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><CampoError nombre="tipo" /></div>
        </div>
        <div className="formulario__fila">
          <div className="campo"><label htmlFor="duracion_min">Minutos por sesión (opcional)</label><input {...campo('duracion_min')} type="number" min={1} max={600} inputMode="numeric" /><CampoError nombre="duracion_min" /></div>
          <label className="casilla casilla--alineada"><input type="checkbox" checked={datos.requiere_cuenta} onChange={(e) => setDatos((d) => ({ ...d, requiere_cuenta: e.target.checked }))} /> Pide crear una cuenta</label>
        </div>
        <div className="formulario__acciones">
          <Link className="boton boton--secundario" to="/panel">Cancelar</Link>
          <button className="boton" disabled={enviando}>{enviando ? 'Guardando…' : existente ? 'Guardar cambios' : 'Agregar al catálogo'}</button>
        </div>
      </form>
    </div>
  );
}
