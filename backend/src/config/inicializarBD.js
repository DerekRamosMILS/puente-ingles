// Crea las tablas si no existen, aplica las migraciones y carga los datos iniciales.
// Es idempotente: se puede ejecutar muchas veces sin duplicar nada.
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';
import { config } from './env.js';
import { Usuario } from '../models/usuario.model.js';
import { Recurso } from '../models/recurso.model.js';
import { recursosIniciales } from '../../db/datos-iniciales.js';

const rutaEsquema = new URL('../../db/schema.sql', import.meta.url);

async function crearTablas() {
  const sql = await readFile(rutaEsquema, 'utf8');
  const sentencias = sql
    .split('\n')
    .filter((linea) => !linea.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((sentencia) => sentencia.trim())
    .filter(Boolean);

  for (const sentencia of sentencias) {
    await pool.query(sentencia);
  }
}

async function existeColumna(tabla, columna) {
  const [filas] = await pool.execute(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tabla, columna]
  );
  return Number(filas[0].n) > 0;
}

// La base del avance ya existe en Aiven: estas migraciones la ponen al día sin perder datos
async function migrar() {
  const aplicadas = [];
  await pool.query(
    "ALTER TABLE usuarios MODIFY rol ENUM('admin', 'editor', 'estudiante') NOT NULL DEFAULT 'estudiante'"
  );
  if (!(await existeColumna('usuarios', 'activo'))) {
    await pool.query('ALTER TABLE usuarios ADD COLUMN activo BOOLEAN NOT NULL DEFAULT TRUE AFTER rol');
    aplicadas.push('usuarios.activo');
  }
  if (!(await existeColumna('usuarios', 'version_token'))) {
    await pool.query('ALTER TABLE usuarios ADD COLUMN version_token INT UNSIGNED NOT NULL DEFAULT 0 AFTER activo');
    aplicadas.push('usuarios.version_token');
  }
  return aplicadas;
}

async function crearUsuariosIniciales() {
  const creados = [];
  for (const datos of [config.semilla.admin, config.semilla.editor]) {
    if (!datos.correo || !datos.password) continue;
    const existente = await Usuario.buscarPorCorreo(datos.correo);
    if (existente) continue;
    const passwordHash = await bcrypt.hash(datos.password, config.bcryptRondas);
    await Usuario.crear({ nombre: datos.nombre, correo: datos.correo, passwordHash, rol: datos.rol });
    creados.push(`${datos.correo} (${datos.rol})`);
  }
  return creados;
}

async function cargarRecursosIniciales() {
  if ((await Recurso.contar()) > 0) return 0;
  const admin = config.semilla.admin.correo ? await Usuario.buscarPorCorreo(config.semilla.admin.correo) : null;
  for (const recurso of recursosIniciales) {
    await Recurso.crear(recurso, admin?.id ?? null);
  }
  return recursosIniciales.length;
}

export async function inicializarBD({ silencioso = false } = {}) {
  await crearTablas();
  const migraciones = await migrar();
  const usuarios = await crearUsuariosIniciales();
  const recursos = await cargarRecursosIniciales();

  if (silencioso) return;
  console.log('✔ Tablas verificadas: usuarios, recursos, favoritos, vocabulario');
  if (migraciones.length) console.log(`✔ Migraciones aplicadas: ${migraciones.join(', ')}`);
  if (usuarios.length) console.log(`✔ Usuarios iniciales creados: ${usuarios.join(', ')}`);
  if (recursos) console.log(`✔ ${recursos} recursos iniciales cargados`);

  const [[{ admins }]] = await pool.query("SELECT COUNT(*) AS admins FROM usuarios WHERE rol = 'admin'");
  if (Number(admins) === 0) {
    console.warn('⚠ No hay administradores: define SEED_ADMIN_CORREO y SEED_ADMIN_PASSWORD en .env');
  }
}
