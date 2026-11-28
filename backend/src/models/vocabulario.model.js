// Modelo de vocabulario: palabras que cada usuario guarda desde el diccionario.
// Todas las consultas filtran por usuario_id: nadie puede leer ni tocar palabras de otra persona.
import { pool } from '../config/db.js';

const CAMPOS = 'id, palabra, fonetica, categoria, definicion, ejemplo, traduccion, audio_url, nota, creado_en';

export const Vocabulario = {
  async listar(usuarioId, { q } = {}, { limite = 12, offset = 0 } = {}) {
    const condiciones = ['usuario_id = ?'];
    const valores = [usuarioId];
    if (q) {
      const patron = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      condiciones.push('(palabra LIKE ? OR traduccion LIKE ? OR nota LIKE ?)');
      valores.push(patron, patron, patron);
    }
    const donde = `WHERE ${condiciones.join(' AND ')}`;
    const [[filas], [conteo]] = await Promise.all([
      pool.execute(`SELECT ${CAMPOS} FROM vocabulario ${donde} ORDER BY creado_en DESC, id DESC LIMIT ? OFFSET ?`, [
        ...valores,
        limite,
        offset,
      ]),
      pool.execute(`SELECT COUNT(*) AS total FROM vocabulario ${donde}`, valores),
    ]);
    return { datos: filas, total: Number(conteo[0].total) };
  },

  async obtener(usuarioId, id) {
    const [filas] = await pool.execute(`SELECT ${CAMPOS} FROM vocabulario WHERE id = ? AND usuario_id = ?`, [
      id,
      usuarioId,
    ]);
    return filas[0] ?? null;
  },

  async crear(usuarioId, datos) {
    const [resultado] = await pool.execute(
      `INSERT INTO vocabulario
         (usuario_id, palabra, fonetica, categoria, definicion, ejemplo, traduccion, audio_url, nota)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        usuarioId,
        datos.palabra,
        datos.fonetica,
        datos.categoria,
        datos.definicion,
        datos.ejemplo,
        datos.traduccion,
        datos.audio_url,
        datos.nota,
      ]
    );
    return this.obtener(usuarioId, resultado.insertId);
  },

  async actualizarNota(usuarioId, id, nota) {
    const [resultado] = await pool.execute('UPDATE vocabulario SET nota = ? WHERE id = ? AND usuario_id = ?', [
      nota,
      id,
      usuarioId,
    ]);
    return resultado.affectedRows > 0 ? this.obtener(usuarioId, id) : null;
  },

  async eliminar(usuarioId, id) {
    const [resultado] = await pool.execute('DELETE FROM vocabulario WHERE id = ? AND usuario_id = ?', [id, usuarioId]);
    return resultado.affectedRows > 0;
  },
};
