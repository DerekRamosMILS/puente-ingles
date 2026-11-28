// Pruebas unitarias del servicio que consume las APIs externas (fetch simulado).
import { jest } from '@jest/globals';
import {
  buscarPalabra,
  normalizarEntradas,
  traducir,
  limpiarCache,
  textoDeHTML,
  normalizarWiktionary,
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

// ---------- Respaldo con Wiktionary ----------
// Forma real de https://en.wiktionary.org/api/rest_v1/page/definition/run (recortada)
const WIKTIONARY_RUN = {
  en: [
    { partOfSpeech: 'Symbol', language: 'Translingual', definitions: [{ definition: 'ISO 639 code for <b>Kirundi</b>.' }] },
    {
      partOfSpeech: 'Verb',
      language: 'English',
      definitions: [
        {
          definition: 'To move <a rel="mw:WikiLink" href="/wiki/swiftly">swiftly</a>.\n<ol><li>To move forward quickly.</li></ol>',
          parsedExamples: [{ example: '<b>Run</b>, and you might still catch the train<span typeof="mw:Entity">!</span>' }],
        },
        { definition: '' },
      ],
    },
  ],
};

test('textoDeHTML quita etiquetas, sub-acepciones y entidades', () => {
  expect(textoDeHTML('To move <a href="/wiki/x">swiftly</a> &amp; fast.\n<ol><li>sub</li></ol>')).toBe('To move swiftly & fast.');
  expect(textoDeHTML('<span></span>')).toBeNull();
  expect(textoDeHTML(undefined)).toBeNull();
});

test('normalizarWiktionary toma solo las acepciones en inglés y descarta definiciones vacías', () => {
  expect(normalizarWiktionary(WIKTIONARY_RUN, 'run')).toEqual({
    palabra: 'run',
    fonetica: null,
    audio: null,
    significados: [
      { categoria: 'verb', definiciones: [{ definicion: 'To move swiftly.', ejemplo: 'Run, and you might still catch the train!' }], sinonimos: [] },
    ],
    fuente: 'https://en.wiktionary.org/wiki/run',
    licencia: 'CC BY-SA 4.0',
  });
  expect(normalizarWiktionary({ en: [] }, 'x')).toBeNull();
  expect(normalizarWiktionary(null, 'x')).toBeNull();
});

test('si la API principal responde 403, se usa Wiktionary como respaldo', async () => {
  const fetch = simularApisExternas({ estado: 403, respaldo: { estado: 200, cuerpo: WIKTIONARY_RUN } });
  const resultado = await buscarPalabra('run');
  expect(resultado).toMatchObject({ palabra: 'run', proveedor: 'Wiktionary', traduccion: 'hola' });
  expect(fetch.mock.calls.map(([url]) => new URL(url).host).sort()).toEqual(['diccionario.prueba', 'respaldo.prueba', 'traduccion.prueba']);
});

test('si fallan la principal y el respaldo, se informa el error original (502)', async () => {
  simularApisExternas({ estado: 503 });
  await expect(buscarPalabra('run')).rejects.toMatchObject({ estado: 502, message: expect.stringContaining('503') });
});

test('un 404 de la API principal significa que no existe: no se consulta el respaldo', async () => {
  const fetch = simularApisExternas({ estado: 404 });
  await expect(buscarPalabra('qwrtpz')).rejects.toMatchObject({ estado: 404 });
  expect(fetch.mock.calls.some(([url]) => String(url).includes('respaldo.prueba'))).toBe(false);
});

test('traducir quita comillas de la memoria de MyMemory y descarta valores basura', async () => {
  simularApisExternas({ traduccion: '"Serendipia"' });
  await expect(traducir('serendipity')).resolves.toBe('Serendipia');
  jest.restoreAllMocks();
  simularApisExternas({ traduccion: 'testvalue' });
  await expect(traducir('hello')).resolves.toBeNull();
});
