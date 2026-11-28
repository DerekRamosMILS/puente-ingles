// Pruebas funcionales de favoritos, diccionario (API externa simulada) y vocabulario.
import { jest } from '@jest/globals';
import request from 'supertest';
import { crearApp } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { limpiarCache } from '../../src/services/diccionario.service.js';
import { reiniciarBD, crearUsuario, auth, simularApisExternas } from '../ayudantes.js';

const app = crearApp();
let ana;

beforeAll(async () => {
  await reiniciarBD();
  ana = await crearUsuario({ nombre: 'Ana' });
});
afterEach(() => {
  jest.restoreAllMocks();
  limpiarCache();
});
afterAll(() => pool.end());

describe('favoritos', () => {
  test('guardar, listar paginado, consultar ids y quitar', async () => {
    await request(app).post('/api/favoritos/1').set(auth(ana.token)).expect(201);
    await request(app).post('/api/favoritos/1').set(auth(ana.token)).expect(200); // idempotente
    await request(app).post('/api/favoritos/2').set(auth(ana.token)).expect(201);

    const lista = await request(app).get('/api/favoritos?limite=1').set(auth(ana.token)).expect(200);
    expect(lista.body.paginacion).toMatchObject({ total: 2, totalPaginas: 2 });

    const ids = await request(app).get('/api/favoritos/ids').set(auth(ana.token)).expect(200);
    expect(ids.body.datos.sort()).toEqual([1, 2]);

    await request(app).delete('/api/favoritos/1').set(auth(ana.token)).expect(200);
    await request(app).delete('/api/favoritos/1').set(auth(ana.token)).expect(404);
  });

  test('no se puede guardar un recurso que no existe', async () => {
    await request(app).post('/api/favoritos/9999').set(auth(ana.token)).expect(404);
  });

  test('sin sesión no hay favoritos (401)', async () => {
    await request(app).get('/api/favoritos').expect(401);
  });
});

describe('diccionario (API externa)', () => {
  test('consulta pública: devuelve los datos normalizados y la traducción', async () => {
    simularApisExternas();
    const res = await request(app).get('/api/diccionario/Hello').expect(200);
    expect(res.body.datos).toMatchObject({ palabra: 'hello', traduccion: 'hola', fonetica: '/həˈləʊ/' });
    expect(res.headers['cache-control']).toMatch(/max-age=3600/);
  });

  test('palabra inexistente → 404; API caída → 502', async () => {
    simularApisExternas({ estado: 404 });
    await request(app).get('/api/diccionario/qwertyzzz').expect(404);
    jest.restoreAllMocks();
    simularApisExternas({ estado: 503 });
    const res = await request(app).get('/api/diccionario/hello').expect(502);
    expect(res.body.ok).toBe(false);
  });

  test('una palabra con caracteres no permitidos responde 400 sin llamar a la API', async () => {
    const fetch = simularApisExternas();
    await request(app).get('/api/diccionario/hola123').expect(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('vocabulario', () => {
  let id;

  test('guardar una palabra toma los datos del diccionario, no del cliente', async () => {
    simularApisExternas();
    const res = await request(app)
      .post('/api/vocabulario')
      .set(auth(ana.token))
      .send({ palabra: 'hello', nota: 'Saludo informal', definicion: 'TEXTO FALSO DEL CLIENTE' })
      .expect(201);
    id = res.body.datos.id;
    expect(res.body.datos).toMatchObject({
      palabra: 'hello',
      definicion: 'A greeting said when meeting someone.',
      traduccion: 'hola',
      ejemplo: 'Hello, everyone.',
      nota: 'Saludo informal',
    });
  });

  test('la misma palabra dos veces responde 409', async () => {
    simularApisExternas();
    await request(app).post('/api/vocabulario').set(auth(ana.token)).send({ palabra: 'hello' }).expect(409);
  });

  test('listar con búsqueda y paginación', async () => {
    const res = await request(app).get('/api/vocabulario?q=hol&limite=5').set(auth(ana.token)).expect(200);
    expect(res.body.datos.map((p) => p.palabra)).toEqual(['hello']);
    expect(res.body.paginacion.total).toBe(1);
  });

  test('editar la nota y eliminar la palabra', async () => {
    const res = await request(app).put(`/api/vocabulario/${id}`).set(auth(ana.token)).send({ nota: 'Hola en inglés' }).expect(200);
    expect(res.body.datos.nota).toBe('Hola en inglés');
    await request(app).delete(`/api/vocabulario/${id}`).set(auth(ana.token)).expect(200);
    await request(app).delete(`/api/vocabulario/${id}`).set(auth(ana.token)).expect(404);
  });
});
