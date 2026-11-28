// Pruebas funcionales de autenticación: peticiones HTTP reales a la app con MySQL.
import request from 'supertest';
import { crearApp } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { reiniciarBD, crearUsuario, auth, PASSWORD } from '../ayudantes.js';

const app = crearApp();
beforeAll(reiniciarBD);
afterAll(() => pool.end());

describe('registro público', () => {
  test('crea una cuenta de estudiante y devuelve una sesión lista para usar', async () => {
    const res = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Ana López', correo: 'Ana@Correo.test', password: PASSWORD })
      .expect(201);
    expect(res.body.datos.usuario).toMatchObject({ correo: 'ana@correo.test', rol: 'estudiante', permisos: ['favoritos:gestionar', 'vocabulario:gestionar'] });
    expect(res.body.datos.usuario).not.toHaveProperty('password_hash');
    await request(app).get('/api/auth/perfil').set(auth(res.body.datos.token)).expect(200);
  });

  test('un correo repetido responde 409', async () => {
    await request(app).post('/api/auth/registro').send({ nombre: 'Ana Dos', correo: 'ana@correo.test', password: PASSWORD }).expect(409);
  });
});

describe('inicio de sesión', () => {
  test('con datos correctos devuelve token, expiración y permisos', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: 'editora@puente.test', password: 'EditoraPrueba123' }).expect(200);
    expect(res.body.datos).toMatchObject({ tipo: 'Bearer', usuario: { rol: 'editor' } });
    expect(new Date(res.body.datos.expiraEn).getTime()).toBeGreaterThan(Date.now());
    expect(res.body.datos.usuario.permisos).toContain('recursos:crear');
  });

  test('correo inexistente y contraseña incorrecta dan el mismo mensaje (no revela cuentas)', async () => {
    const a = await request(app).post('/api/auth/login').send({ correo: 'nadie@x.test', password: 'Otra12345' }).expect(401);
    const b = await request(app).post('/api/auth/login').send({ correo: 'editora@puente.test', password: 'Otra12345' }).expect(401);
    expect(a.body.error.mensaje).toBe(b.body.error.mensaje);
  });

  test('una cuenta desactivada no puede iniciar sesión', async () => {
    const { usuario } = await crearUsuario({ activo: false });
    await request(app).post('/api/auth/login').send({ correo: usuario.correo, password: PASSWORD }).expect(401);
  });
});

describe('cierre de sesión', () => {
  test('después del logout el mismo token ya no sirve', async () => {
    const { token } = await crearUsuario();
    await request(app).get('/api/favoritos').set(auth(token)).expect(200);
    await request(app).post('/api/auth/logout').set(auth(token)).expect(200);
    const res = await request(app).get('/api/favoritos').set(auth(token)).expect(401);
    expect(res.body.error.mensaje).toMatch(/ya no es válida/);
  });
});
