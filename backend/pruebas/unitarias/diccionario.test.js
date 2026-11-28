// Pruebas unitarias del servicio que consume las APIs externas (fetch simulado).
import { jest } from '@jest/globals';
import {
  buscarPalabra,
  normalizarEntradas,
  traducir,
  limpiarCache,
} from '../../src/services/diccionario.service.js';
import { ENTRADA_HELLO, simularApisExternas } from '../ayudantes.js';

afterEach(() => {
  jest.restoreAllMocks();
  limpiarCache();
});

test('normalizarEntradas deja solo los datos que usa la app', () => {
  expect(normalizarEntradas(ENTRADA_HELLO, 'hello')).toEqual({
    palabra: 'hello',
    fonetica: '/həˈləʊ/',
    audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/hello-uk.mp3',
    significados: [
      { categoria: 'interjection', definiciones: [{ definicion: 'A greeting said when meeting someone.', ejemplo: 'Hello, everyone.' }], sinonimos: ['greeting', 'hi'] },
      { categoria: 'noun', definiciones: [{ definicion: '"Hello!" or an equivalent greeting.', ejemplo: null }], sinonimos: [] },
    ],
    fuente: 'https://en.wiktionary.org/wiki/hello',
    licencia: 'CC BY-SA 3.0',
  });
});

test('normalizarEntradas descarta respuestas vacías o con forma inesperada', () => {
  expect(normalizarEntradas([], 'x')).toBeNull();
  expect(normalizarEntradas({ title: 'error' }, 'x')).toBeNull();
  expect(normalizarEntradas([{ word: 'x', meanings: [{ partOfSpeech: 'noun', definitions: [] }] }], 'x')).toBeNull();
});

test('buscarPalabra combina diccionario y traducción, y la segunda vez usa la caché', async () => {
  const fetch = simularApisExternas();
  const primera = await buscarPalabra('Hello');
  expect(primera).toMatchObject({ palabra: 'hello', traduccion: 'hola', desdeCache: false });
  expect(fetch).toHaveBeenCalledTimes(2); // diccionario + traducción

  const segunda = await buscarPalabra('hello');
  expect(segunda.desdeCache).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2); // no volvió a salir a internet
});

test('si la palabra no existe responde 404 con un mensaje claro', async () => {
  simularApisExternas({ estado: 404 });
  await expect(buscarPalabra('qwertyzzz')).rejects.toMatchObject({ estado: 404 });
});

test('si la API externa falla responde 502', async () => {
  simularApisExternas({ estado: 500 });
  await expect(buscarPalabra('hello')).rejects.toMatchObject({ estado: 502 });
});

test('si la API externa tarda demasiado responde 504 (tiempo límite)', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
  await expect(buscarPalabra('hello')).rejects.toMatchObject({ estado: 504 });
});

test('si no hay conexión responde 502', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
  await expect(buscarPalabra('hello')).rejects.toMatchObject({ estado: 502 });
});

test('si la API devuelve algo que no es JSON responde 502', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>caído</html>', { status: 200 }));
  await expect(buscarPalabra('hello')).rejects.toMatchObject({ estado: 502 });
});

test('una palabra inválida ni siquiera llama a la API', async () => {
  const fetch = simularApisExternas();
  await expect(buscarPalabra('<script>')).rejects.toMatchObject({ estado: 400 });
  expect(fetch).not.toHaveBeenCalled();
});

test('la traducción es opcional: si falla devuelve null y no rompe la búsqueda', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
    String(url).includes('traduccion')
      ? Promise.reject(new TypeError('fetch failed'))
      : new Response(JSON.stringify(ENTRADA_HELLO), { status: 200 })
  );
  await expect(buscarPalabra('hello')).resolves.toMatchObject({ palabra: 'hello', traduccion: null });
});

test('traducir ignora avisos de la API en lugar de mostrarlos como traducción', async () => {
  simularApisExternas({ traduccion: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS' });
  await expect(traducir('hello')).resolves.toBeNull();
});

test('las peticiones a las APIs externas se identifican con User-Agent (Cloudflare rechaza las anónimas con 403)', async () => {
  const fetch = simularApisExternas();
  await buscarPalabra('hello');
  for (const [, opciones] of fetch.mock.calls) {
    expect(opciones.headers['User-Agent']).toMatch(/^Puente\//);
    expect(opciones.signal).toBeDefined();
  }
});
