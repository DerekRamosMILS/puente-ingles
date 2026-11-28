// Modelo de usuarios: únicamente consultas SQL, sin lógica HTTP.
import { pool } from '../config/db.js';

const CAMPOS_PUBLICOS = 'id, nombre, correo, rol, activo, creado_en';
const normalizar = (fila) => (fila ? { ...fila, activo: Boolean(fila.activo) } : null);

export const Usuario = {
  async buscarPorCorreo(correo) {
    // Incluye password_hash y version_token: solo los usa el login
    const [filas] = await pool.execute(
      `SELECT ${CAMPOS_PUBLICOS}, password_hash, version_token FROM usuarios WHERE correo = ?`,
      [correo]
    );
    return normalizar(filas[0] ?? null);
  },

  async buscarPorId(id) {
    const [filas] = await pool.execute(`SELECT ${CAMPOS_PUBLICOS} FROM usuarios WHERE id = ?`, [id]);
    return normalizar(filas[0] ?? null);
  },

  // Lo que necesita verificarToken en cada petición: rol vigente, si está activo y la versión del token
  async datosDeSesion(id) {
    const [filas] = await pool.execute('SELECT id, nombre, rol, activo, version_token FROM usuarios WHERE id = ?', [id]);
    return normalizar(filas[0] ?? null);
  },

  async crear({ nombre, correo, passwordHash, rol }) {
    const [resultado] = await pool.execute(
      'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES (?, ?, ?, ?)',
      [nombre, correo, passwordHash, rol]
    );
    return this.buscarPorId(resultado.insertId);
  },

  async listar({ rol, q, activo } = {}, { limite = 20, offset = 0 } = {}) {
    const condiciones = [];
    const valores = [];
    if (rol) {
      condiciones.push('rol = ?');
      valores.push(rol);
    }
    if (activo !== undefined) {
      condiciones.push('activo = ?');
      valores.push(activo);
    }
    if (q) {
      const patron = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      condiciones.push('(nombre LIKE ? OR correo LIKE ?)');
      valores.push(patron, patron);
    }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const [[filas], [conteo]] = await Promise.all([
      pool.execute(
        `SELECT ${CAMPOS_PUBLICOS},
                (SELECT COUNT(*) FROM favoritos f WHERE f.usuario_id = usuarios.id) AS favoritos,
                (SELECT COUNT(*) FROM vocabulario v WHERE v.usuario_id = usuarios.id) AS palabras
         FROM usuarios ${donde} ORDER BY creado_en DESC, id DESC LIMIT ? OFFSET ?`,
        [...valores, limite, offset]
      ),
      pool.execute(`SELECT COUNT(*) AS total FROM usuarios ${donde}`, valores),
    ]);
    return {
      datos: filas.map((f) => ({ ...normalizar(f), favoritos: Number(f.favoritos), palabras: Number(f.palabras) })),
      total: Number(conteo[0].total),
    };
  },

  // Cambiar rol o desactivar sube version_token: los tokens que ya existían dejan de servir
  async actualizarAcceso(id, { rol, activo }) {
    const cambios = [];
    const valores = [];
    if (rol !== undefined) {
      cambios.push('rol = ?');
      valores.push(rol);
    }
    if (activo !== undefined) {
      cambios.push('activo = ?');
      valores.push(activo);
    }
    cambios.push('version_token = version_token + 1');
    await pool.execute(`UPDATE usuarios SET ${cambios.join(', ')} WHERE id = ?`, [...valores, id]);
    return this.buscarPorId(id);
  },

  // Cerrar sesión: invalida todos los tokens emitidos antes de este momento
  async invalidarTokens(id) {
    await pool.execute('UPDATE usuarios SET version_token = version_token + 1 WHERE id = ?', [id]);
  },
};
