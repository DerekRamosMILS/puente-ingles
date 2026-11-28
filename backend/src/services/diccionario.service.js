// Integración con APIs externas (REST):
//  1) Free Dictionary API  → definiciones, pronunciación (texto y audio) y ejemplos en inglés.
//  2) MyMemory Translation → traducción de la palabra al español (complemento opcional).
//
// Parte del ejemplo que dio GitHub Copilot (docs/ia/2-api-externa.copilot.js) y lo ajusta:
//  - Tiempo límite con AbortSignal.timeout: si la API no responde, no se queda colgada la petición.
//  - La palabra se valida ANTES de llamar a la API (no se gasta una llamada en basura).
//  - La respuesta se normaliza: el frontend recibe solo lo que usa y siempre con la misma forma.
//  - Caché en memoria por 24 h: palabras repetidas no vuelven a salir a internet.
//  - Los errores se lanzan como ErrorApi (502/504) y los atiende el manejador central.
//  - Si la traducción falla, la búsqueda sigue funcionando sin ella (degradación elegante).
//  - Si la API principal falla (en producción, dictionaryapi.dev bloquea con 403 las IP de Render),
//    se consulta Wiktionary REST como respaldo, que es la misma fuente de las definiciones.
import { config } from '../config/env.js';
import { ErrorApi } from '../utils/ErrorApi.js';

export const PALABRA_VALIDA = /^[a-z]+(?:[ '-][a-z]+)*$/;
const MAX_CACHE = 300;
const cache = new Map(); // palabra -> { expira, valor }

// Algunas APIs públicas (detrás de Cloudflare) rechazan con 403 las peticiones sin User-Agent,
// como las del fetch de Node. Nos identificamos con el nombre del proyecto y su URL.
const ENCABEZADOS = Object.freeze({
  Accept: 'application/json',
  'User-Agent': 'Puente/2.0 (proyecto academico; +https://puente-ingles.onrender.com)',
});

export function normalizarPalabra(valor) {
  return typeof valor === 'string' ? valor.trim().toLowerCase().replace(/\s+/g, ' ') : '';
}

export function esPalabraValida(palabra) {
  return palabra.length >= 1 && palabra.length <= 40 && PALABRA_VALIDA.test(palabra);
}

// Petición HTTP con tiempo límite. Devuelve el JSON, o null si la API respondió 404.
async function pedirJSON(url, timeoutMs) {
  let respuesta;
  try {
    respuesta = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: ENCABEZADOS });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new ErrorApi(504, 'El diccionario tardó demasiado en responder. Intenta de nuevo.');
    }
    throw new ErrorApi(502, 'No se pudo conectar con el servicio de diccionario.');
  }
  if (respuesta.status === 404) return null;
  if (!respuesta.ok) throw new ErrorApi(502, `El servicio de diccionario respondió con error ${respuesta.status}.`);
  try {
    return await respuesta.json();
  } catch {
    throw new ErrorApi(502, 'El servicio de diccionario devolvió una respuesta que no es JSON.');
  }
}

const textoSeguro = (valor, maximo) => (typeof valor === 'string' && valor.trim() ? valor.trim().slice(0, maximo) : null);

// Convierte la respuesta de dictionaryapi.dev (un arreglo de entradas) a la forma que usa Puente
export function normalizarEntradas(entradas, palabra) {
  if (!Array.isArray(entradas) || entradas.length === 0) return null;
  const fonetica =
    entradas.flatMap((e) => [e.phonetic, ...(e.phonetics ?? []).map((f) => f.text)]).map((t) => textoSeguro(t, 80)).find(Boolean) ?? null;
  const audio =
    entradas
      .flatMap((e) => e.phonetics ?? [])
      .map((f) => f.audio)
      .find((a) => typeof a === 'string' && a.startsWith('https://')) ?? null;

  const significados = entradas
    .flatMap((e) => e.meanings ?? [])
    .slice(0, 4)
    .map((m) => ({
      categoria: textoSeguro(m.partOfSpeech, 30) ?? 'otro',
      definiciones: (m.definitions ?? [])
        .slice(0, 3)
        .map((d) => ({ definicion: textoSeguro(d.definition, 500), ejemplo: textoSeguro(d.example, 300) }))
        .filter((d) => d.definicion),
      sinonimos: [...new Set([...(m.synonyms ?? []), ...(m.definitions ?? []).flatMap((d) => d.synonyms ?? [])])]
        .filter((s) => typeof s === 'string')
        .slice(0, 6),
    }))
    .filter((m) => m.definiciones.length > 0);

  if (significados.length === 0) return null;
  return {
    palabra: textoSeguro(entradas[0].word, 40) ?? palabra,
    fonetica,
    audio,
    significados,
    fuente: textoSeguro(entradas[0].sourceUrls?.[0], 255),
    licencia: textoSeguro(entradas[0].license?.name, 60),
  };
}

// ---------- Respaldo: Wiktionary REST ----------
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

// Wiktionary devuelve las definiciones con HTML (enlaces, cursivas y sub-acepciones en <ol>).
// Se quita la lista anidada, las etiquetas y las entidades: queda solo texto.
export function textoDeHTML(html, maximo = 500) {
  if (typeof html !== 'string') return null;
  const texto = html
    .replace(/<ol[\s\S]*$/i, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTIDADES[e])
    .replace(/\s+/g, ' ')
    .trim();
  return texto ? texto.slice(0, maximo) : null;
}

export function normalizarWiktionary(datos, palabra) {
  const entradas = (Array.isArray(datos?.en) ? datos.en : []).filter((e) => e.language === 'English');
  const significados = entradas
    .map((e) => ({
      categoria: textoSeguro(e.partOfSpeech, 30)?.toLowerCase() ?? 'otro',
      definiciones: (e.definitions ?? [])
        .map((d) => ({
          definicion: textoDeHTML(d.definition),
          ejemplo: textoDeHTML(d.parsedExamples?.[0]?.example ?? d.examples?.[0], 300),
        }))
        .filter((d) => d.definicion)
        .slice(0, 3),
      sinonimos: [],
    }))
    .filter((m) => m.definiciones.length > 0)
    .slice(0, 4);
  if (significados.length === 0) return null;
  return {
    palabra,
    fonetica: null,
    audio: null,
    significados,
    fuente: `https://en.wiktionary.org/wiki/${encodeURIComponent(palabra)}`,
    licencia: 'CC BY-SA 4.0',
  };
}

// Pide las definiciones a la API principal y, si esta falla, a Wiktionary.
// Un 404 de la principal significa "no existe" y no se reintenta.
async function consultarDefiniciones(palabra) {
  const { url, urlRespaldo, timeoutMs } = config.diccionario;
  try {
    const entradas = await pedirJSON(`${url}${encodeURIComponent(palabra)}`, timeoutMs);
    const resultado = normalizarEntradas(entradas, palabra);
    return resultado && { ...resultado, proveedor: 'Free Dictionary API' };
  } catch (errorPrincipal) {
    if (!urlRespaldo || !(errorPrincipal instanceof ErrorApi)) throw errorPrincipal;
    console.warn(`⚠ Diccionario principal no disponible (${errorPrincipal.message}). Usando Wiktionary.`);
    try {
      const datos = await pedirJSON(`${urlRespaldo}${encodeURIComponent(palabra)}`, timeoutMs);
      const resultado = normalizarWiktionary(datos, palabra);
      return resultado && { ...resultado, proveedor: 'Wiktionary' };
    } catch {
      throw errorPrincipal; // si las dos fallan, se informa el error original (502/504)
    }
  }
}

// La traducción es un extra: cualquier falla devuelve null y no rompe la búsqueda
export async function traducir(palabra) {
  try {
    const correo = config.diccionario.correoTraduccion;
    const url = `${config.diccionario.urlTraduccion}?q=${encodeURIComponent(palabra)}&langpair=en|es${correo ? `&de=${encodeURIComponent(correo)}` : ''}`;
    const datos = await pedirJSON(url, Math.min(config.diccionario.timeoutMs, 3500));
    const texto = datos?.responseData?.translatedText;
    if (Number(datos?.responseStatus) !== 200 || typeof texto !== 'string') return null;
    const limpio = texto.trim().replace(/^["'“”«»]+|["'“”«».]+$/g, '').trim();
    // MyMemory a veces devuelve la misma palabra, avisos en mayúsculas o basura de su memoria colaborativa
    if (!limpio || limpio.toLowerCase() === palabra || /MYMEMORY|QUERY LENGTH|INVALID|testvalue/i.test(limpio)) return null;
    return limpio.slice(0, 120);
  } catch (error) {
    console.warn(`⚠ Traducción no disponible para "${palabra}": ${error.message}`);
    return null;
  }
}

export async function buscarPalabra(palabraCruda) {
  const palabra = normalizarPalabra(palabraCruda);
  if (!esPalabraValida(palabra)) {
    throw ErrorApi.solicitudInvalida('Escribe una palabra en inglés (solo letras, espacio, apóstrofo o guion; máximo 40).');
  }

  const enCache = cache.get(palabra);
  if (enCache && enCache.expira > Date.now()) return { ...enCache.valor, desdeCache: true };

  const [resultado, traduccion] = await Promise.all([consultarDefiniciones(palabra), traducir(palabra)]);
  if (!resultado) throw ErrorApi.noEncontrado(`No encontramos "${palabra}" en el diccionario. Revisa la ortografía.`);

  const valor = { ...resultado, traduccion };
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value); // sale la más antigua
  cache.set(palabra, { expira: Date.now() + config.diccionario.cacheMinutos * 60_000, valor });
  return { ...valor, desdeCache: false };
}

export function limpiarCache() {
  cache.clear();
}
