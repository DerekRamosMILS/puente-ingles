// Modelo de favoritos: relación entre un usuario y los recursos que guardó.
import { pool } from '../config/db.js';

export const Favorito = {
  async listar(usuarioId, { limite = 12, offset = 0 } = {}) {
    const [[filas], [conteo]] = await Promise.all([
      pool.execute(
        `SELECT r.id, r.titulo, r.descripcion, r.url, r.tipo, r.nivel, r.habilidad, r.duracion_min,
                r.requiere_cuenta, f.creado_en AS guardado_en
         FROM favoritos f JOIN recursos r ON r.id = f.recurso_id
         WHERE f.usuario_id = ?
         ORDER BY f.creado_en DESC, r.id DESC LIMIT ? OFFSET ?`,
        [usuarioId, limite, offset]
      ),
      pool.execute('SELECT COUNT(*) AS total FROM favoritos WHERE usuario_id = ?', [usuarioId]),
    ]);
    return {
      datos: filas.map((f) => ({ ...f, requiere_cuenta: Boolean(f.requiere_cuenta) })),
      total: Number(conteo[0].total),
    };
  },

  // Solo los ids: la interfaz los usa para pintar el corazón de cada tarjeta del catálogo
  async ids(usuarioId) {
    const [filas] = await pool.execute('SELECT recurso_id FROM favoritos WHERE usuario_id = ?', [usuarioId]);
    return filas.map((f) => f.recurso_id);
  },

  // INSERT IGNORE: guardar dos veces el mismo favorito no es un error (operación idempotente)
  async agregar(usuarioId, recursoId) {
    const [resultado] = await pool.execute(
      'INSERT IGNORE INTO favoritos (usuario_id, recurso_id) VALUES (?, ?)',
      [usuarioId, recursoId]
    );
    return resultado.affectedRows > 0;
  },

  async quitar(usuarioId, recursoId) {
    const [resultado] = await pool.execute('DELETE FROM favoritos WHERE usuario_id = ? AND recurso_id = ?', [
      usuarioId,
      recursoId,
    ]);
    return resultado.affectedRows > 0;
  },
};
