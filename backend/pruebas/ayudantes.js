// Utilidades compartidas por las pruebas funcionales y de seguridad.
import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
import { inicializarBD } from '../src/config/inicializarBD.js';
import { generarToken } from '../src/controllers/auth.controller.js';
import { limpiarCache } from '../src/services/diccionario.service.js';

export const PASSWORD = 'Segura123';

// Deja la base en un estado conocido: tablas vacías + admin, editora y 14 recursos iniciales
export async function reiniciarBD() {
  await inicializarBD({ silencioso: true });
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const tabla of ['vocabulario', 'favoritos', 'recursos', 'usuarios']) await pool.query(`TRUNCATE TABLE ${tabla}`);
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');
  await inicializarBD({ silencioso: true });
  limpiarCache();
}

// Crea un usuario directo en MySQL y devuelve { usuario, token }
export async function crearUsuario({ rol = 'estudiante', nombre, correo, activo = true } = {}) {
  const sufijo = Math.random().toString(36).slice(2, 8);
  correo ??= `${rol}.${sufijo}@prueba.test`;
  nombre ??= `Usuario ${rol}`;
  const hash = await bcrypt.hash(PASSWORD, 4);
  const [r] = await pool.execute(
    'INSERT INTO usuarios (nombre, correo, password_hash, rol, activo) VALUES (?, ?, ?, ?, ?)',
    [nombre, correo, hash, rol, activo]
  );
  const usuario = { id: r.insertId, nombre, correo, rol, version_token: 0 };
  return { usuario, token: generarToken(usuario) };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

// Respuesta falsa de la API externa (forma real de dictionaryapi.dev)
export const ENTRADA_HELLO = [
  {
    word: 'hello',
    phonetic: '/həˈləʊ/',
    phonetics: [
      { text: '/həˈləʊ/', audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/hello-uk.mp3' },
      { text: '/həˈloʊ/', audio: '' },
    ],
    meanings: [
      {
        partOfSpeech: 'interjection',
        definitions: [
          { definition: 'A greeting said when meeting someone.', example: 'Hello, everyone.', synonyms: ['hi'] },
        ],
        synonyms: ['greeting'],
      },
      { partOfSpeech: 'noun', definitions: [{ definition: '"Hello!" or an equivalent greeting.' }] },
    ],
    license: { name: 'CC BY-SA 3.0' },
    sourceUrls: ['https://en.wiktionary.org/wiki/hello'],
  },
];

const respuestaJSON = (estado, cuerpo) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });

// Simula fetch: diccionario y traducción, sin salir a internet
// respaldo: { estado, cuerpo } que responde Wiktionary simulado; por defecto falla igual que la principal
export function simularApisExternas({ diccionario = ENTRADA_HELLO, estado = 200, traduccion = 'hola', respaldo } = {}) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (String(url).startsWith('https://respaldo.prueba')) {
      const r = respaldo ?? { estado: estado === 200 ? 500 : estado, cuerpo: { title: 'error' } };
      return respuestaJSON(r.estado, r.cuerpo);
    }
    if (String(url).startsWith('https://traduccion.prueba')) {
      return respuestaJSON(200, { responseData: { translatedText: traduccion }, responseStatus: 200 });
    }
    if (estado === 404) return respuestaJSON(404, { title: 'No Definitions Found' });
    return respuestaJSON(estado, diccionario);
  });
}
