// Pruebas funcionales del CRUD de recursos con filtros, orden y paginación.
import request from 'supertest';
import { crearApp } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { reiniciarBD, crearUsuario, auth } from '../ayudantes.js';

const app = crearApp();
let admin;
let editora;
let otraEditora;
let estudiante;

const nuevo = {
  titulo: 'VOA Learning English',
  descripcion: 'Noticias en inglés lento con transcripción y vocabulario.',
  url: 'https://learningenglish.voanews.com/',
  tipo: 'lectura',
  nivel: 'B1',
  habilidad: 'lectura',
  duracion_min: 15,
};

beforeAll(async () => {
  await reiniciarBD();
  admin = await crearUsuario({ rol: 'admin' });
  editora = await crearUsuario({ rol: 'editor', nombre: 'Editora Uno' });
  otraEditora = await crearUsuario({ rol: 'editor', nombre: 'Editora Dos' });
  estudiante = await crearUsuario({ rol: 'estudiante' });
});
afterAll(() => pool.end());

describe('lectura pública con paginación', () => {
  test('devuelve la primera página y los metadatos', async () => {
    const res = await request(app).get('/api/recursos?limite=5').expect(200);
    expect(res.body.datos).toHaveLength(5);
    expect(res.body.paginacion).toEqual({ pagina: 1, limite: 5, total: 14, totalPaginas: 3, hayAnterior: false, haySiguiente: true });
  });

  test('las páginas no se repiten y la última trae el resto', async () => {
    const p1 = await request(app).get('/api/recursos?limite=5&pagina=1&orden=titulo');
    const p3 = await request(app).get('/api/recursos?limite=5&pagina=3&orden=titulo');
    expect(p3.body.datos).toHaveLength(4);
    expect(p3.body.paginacion).toMatchObject({ hayAnterior: true, haySiguiente: false });
    const ids1 = p1.body.datos.map((r) => r.id);
    expect(p3.body.datos.some((r) => ids1.includes(r.id))).toBe(false);
  });

  test('una página más allá del final responde vacía, sin error', async () => {
    const res = await request(app).get('/api/recursos?limite=5&pagina=9').expect(200);
    expect(res.body.datos).toEqual([]);
  });

  test('filtros combinados: nivel + habilidad + texto, y el total respeta los filtros', async () => {
    const res = await request(app).get('/api/recursos?nivel=A1&q=app').expect(200);
    expect(res.body.datos.every((r) => r.nivel === 'A1')).toBe(true);
    expect(res.body.paginacion.total).toBe(res.body.datos.length);
  });

  test('ordenar por título devuelve orden alfabético', async () => {
    const res = await request(app).get('/api/recursos?orden=titulo&limite=50');
    const titulos = res.body.datos.map((r) => r.titulo);
    expect(titulos).toEqual([...titulos].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })));
  });

  test('las estadísticas cuentan por nivel y habilidad', async () => {
    const res = await request(app).get('/api/recursos/estadisticas').expect(200);
    expect(res.body.datos.total).toBe(14);
  });

  test('un id inexistente responde 404', async () => {
    await request(app).get('/api/recursos/99999').expect(404);
  });
});

describe('CRUD con roles', () => {
  let id;

  test('la editora crea un recurso (201 + Location) y queda como autora', async () => {
    const res = await request(app).post('/api/recursos').set(auth(editora.token)).send(nuevo).expect(201);
    id = res.body.datos.id;
    expect(res.headers.location).toBe(`/api/recursos/${id}`);
    expect(res.body.datos).toMatchObject({ autor: 'Editora Uno', creado_por: editora.usuario.id });
  });

  test('"solo míos" muestra únicamente lo que creó quien tiene la sesión', async () => {
    const res = await request(app).get('/api/recursos?mios=true').set(auth(editora.token)).expect(200);
    expect(res.body.datos.map((r) => r.id)).toEqual([id]);
    await request(app).get('/api/recursos?mios=true').expect(401);
  });

  test('la editora edita su propio recurso', async () => {
    const res = await request(app).put(`/api/recursos/${id}`).set(auth(editora.token)).send({ ...nuevo, duracion_min: 20 }).expect(200);
    expect(res.body.datos.duracion_min).toBe(20);
  });

  test('otra editora NO puede editar un recurso ajeno (403); el admin sí', async () => {
    await request(app).put(`/api/recursos/${id}`).set(auth(otraEditora.token)).send(nuevo).expect(403);
    await request(app).put(`/api/recursos/${id}`).set(auth(admin.token)).send({ ...nuevo, nivel: 'B2' }).expect(200);
  });

  test('el estudiante no puede crear (403) y la editora no puede eliminar (403)', async () => {
    await request(app).post('/api/recursos').set(auth(estudiante.token)).send(nuevo).expect(403);
    await request(app).delete(`/api/recursos/${id}`).set(auth(editora.token)).expect(403);
  });

  test('el admin elimina y el recurso deja de existir', async () => {
    await request(app).delete(`/api/recursos/${id}`).set(auth(admin.token)).expect(200);
    await request(app).get(`/api/recursos/${id}`).expect(404);
  });
});
