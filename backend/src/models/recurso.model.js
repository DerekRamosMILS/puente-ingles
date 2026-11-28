// Modelo de recursos: todas las consultas SQL del CRUD.
// Siempre se usan marcadores (?) para evitar inyección SQL.
import { pool } from '../config/db.js';
import { ORDENES_RECURSOS } from '../utils/catalogos.js';

const SELECCION = `
  SELECT r.id, r.titulo, r.descripcion, r.url, r.tipo, r.nivel, r.habilidad,
         r.duracion_min, r.requiere_cuenta, r.creado_por, r.creado_en, r.actualizado_en,
         u.nombre AS autor
  FROM recursos r
  LEFT JOIN usuarios u ON u.id = r.creado_por`;

// MySQL devuelve BOOLEAN como 0/1; aquí se convierte a true/false
const normalizar = (fila) => ({ ...fila, requiere_cuenta: Boolean(fila.requiere_cuenta) });

// Arma el WHERE con marcadores a partir de filtros ya validados
function construirFiltro({ nivel, habilidad, tipo, q, autorId } = {}) {
  const condiciones = [];
  const valores = [];
  if (nivel) {
    condiciones.push('r.nivel = ?');
    valores.push(nivel);
  }
  if (habilidad) {
    condiciones.push('r.habilidad = ?');
    valores.push(habilidad);
  }
  if (tipo) {
    condiciones.push('r.tipo = ?');
    valores.push(tipo);
  }
  if (autorId) {
    condiciones.push('r.creado_por = ?');
    valores.push(autorId);
  }
  if (q) {
    // Los comodines % y _ que escriba el usuario se buscan como texto literal
    const patron = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    condiciones.push('(r.titulo LIKE ? OR r.descripcion LIKE ?)');
    valores.push(patron, patron);
  }
  return { donde: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '', valores };
}

export const Recurso = {
  // Devuelve una página de resultados y el total que cumple los filtros
  async listar(filtros = {}, { limite = 12, offset = 0, orden = 'nivel' } = {}) {
    const { donde, valores } = construirFiltro(filtros);
    const ordenSQL = ORDENES_RECURSOS[orden] ?? ORDENES_RECURSOS.nivel;

    // Las dos consultas son independientes: se lanzan en paralelo
    const [[filas], [conteo]] = await Promise.all([
      pool.execute(`${SELECCION} ${donde} ORDER BY ${ordenSQL} LIMIT ? OFFSET ?`, [...valores, limite, offset]),
      pool.execute(`SELECT COUNT(*) AS total FROM recursos r ${donde}`, valores),
    ]);
    return { datos: filas.map(normalizar), total: Number(conteo[0].total) };
  },

  async obtenerPorId(id) {
    const [filas] = await pool.execute(`${SELECCION} WHERE r.id = ?`, [id]);
    return filas[0] ? normalizar(filas[0]) : null;
  },

  async crear(datos, usuarioId) {
    const [resultado] = await pool.execute(
      `INSERT INTO recursos
         (titulo, descripcion, url, tipo, nivel, habilidad, duracion_min, requiere_cuenta, creado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        datos.titulo,
        datos.descripcion,
        datos.url,
        datos.tipo,
        datos.nivel,
        datos.habilidad,
        datos.duracion_min,
        datos.requiere_cuenta,
        usuarioId,
      ]
    );
    return this.obtenerPorId(resultado.insertId);
  },

  async actualizar(id, datos) {
    await pool.execute(
      `UPDATE recursos
       SET titulo = ?, descripcion = ?, url = ?, tipo = ?, nivel = ?, habilidad = ?,
           duracion_min = ?, requiere_cuenta = ?
       WHERE id = ?`,
      [
        datos.titulo,
        datos.descripcion,
        datos.url,
        datos.tipo,
        datos.nivel,
        datos.habilidad,
        datos.duracion_min,
        datos.requiere_cuenta,
        id,
      ]
    );
    return this.obtenerPorId(id);
  },

  async eliminar(id) {
    const [resultado] = await pool.execute('DELETE FROM recursos WHERE id = ?', [id]);
    return resultado.affectedRows > 0;
  },

  async contar() {
    const [filas] = await pool.query('SELECT COUNT(*) AS total FROM recursos');
    return Number(filas[0].total);
  },

  async estadisticas() {
    const [porNivel] = await pool.query(
      "SELECT nivel, COUNT(*) AS total FROM recursos GROUP BY nivel ORDER BY FIELD(nivel, 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')"
    );
    const [porHabilidad] = await pool.query(
      'SELECT habilidad, COUNT(*) AS total FROM recursos GROUP BY habilidad ORDER BY total DESC'
    );
    const total = porNivel.reduce((suma, fila) => suma + Number(fila.total), 0);
    return {
      total,
      porNivel: porNivel.map((f) => ({ nivel: f.nivel, total: Number(f.total) })),
      porHabilidad: porHabilidad.map((f) => ({ habilidad: f.habilidad, total: Number(f.total) })),
    };
  },
};
