// Pruebas funcionales de la sección de administración de usuarios.
import request from 'supertest';
import { crearApp } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { reiniciarBD, crearUsuario, auth, PASSWORD } from '../ayudantes.js';

const app = crearApp();
let admin;

beforeAll(async () => {
  await reiniciarBD();
  admin = await crearUsuario({ rol: 'admin', nombre: 'Admin Pruebas' });
  for (let i = 0; i < 6; i++) await crearUsuario({ nombre: `Estudiante ${i}` });
});
afterAll(() => pool.end());

test('lista usuarios paginados y filtrados por rol, sin exponer contraseñas', async () => {
  const res = await request(app).get('/api/usuarios?rol=estudiante&limite=4').set(auth(admin.token)).expect(200);
  expect(res.body.datos).toHaveLength(4);
  expect(res.body.paginacion).toMatchObject({ total: 6, totalPaginas: 2 });
  expect(JSON.stringify(res.body)).not.toMatch(/password|version_token/);
});

test('crea una cuenta de editor', async () => {
  const res = await request(app)
    .post('/api/usuarios')
    .set(auth(admin.token))
    .send({ nombre: 'Nueva Editora', correo: 'nueva@puente.test', password: PASSWORD, rol: 'editor' })
    .expect(201);
  expect(res.body.datos.rol).toBe('editor');
});

test('cambiar el rol cierra las sesiones abiertas de esa persona', async () => {
  const { usuario, token } = await crearUsuario();
  await request(app).patch(`/api/usuarios/${usuario.id}`).set(auth(admin.token)).send({ rol: 'editor' }).expect(200);
  await request(app).get('/api/auth/perfil').set(auth(token)).expect(401);
  const login = await request(app).post('/api/auth/login').send({ correo: usuario.correo, password: PASSWORD }).expect(200);
  expect(login.body.datos.usuario.rol).toBe('editor');
});

test('desactivar una cuenta la bloquea de inmediato', async () => {
  const { usuario, token } = await crearUsuario();
  await request(app).patch(`/api/usuarios/${usuario.id}`).set(auth(admin.token)).send({ activo: false }).expect(200);
  const res = await request(app).get('/api/favoritos').set(auth(token)).expect(401);
  expect(res.body.error.mensaje).toMatch(/desactivada|ya no es válida/);
});

test('el admin no puede quitarse su propio acceso', async () => {
  await request(app).patch(`/api/usuarios/${admin.usuario.id}`).set(auth(admin.token)).send({ rol: 'estudiante' }).expect(403);
});

test('editor y estudiante no entran a la sección de usuarios (403)', async () => {
  const editor = await crearUsuario({ rol: 'editor' });
  const estudiante = await crearUsuario();
  await request(app).get('/api/usuarios').set(auth(editor.token)).expect(403);
  await request(app).get('/api/usuarios').set(auth(estudiante.token)).expect(403);
});
