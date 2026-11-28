// Pruebas de seguridad: inyección SQL, XSS, manipulación de JWT, escalada de privilegios,
// acceso a datos ajenos (IDOR), fuerza bruta, encabezados HTTP y exposición de datos.
import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { crearApp } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { limpiarCache } from '../../src/services/diccionario.service.js';
import { reiniciarBD, crearUsuario, auth, simularApisExternas, PASSWORD } from '../ayudantes.js';

const app = crearApp();
let admin;
let editora;
let ana;
let beto;

beforeAll(async () => {
  await reiniciarBD();
  admin = await crearUsuario({ rol: 'admin' });
  editora = await crearUsuario({ rol: 'editor' });
  ana = await crearUsuario({ nombre: 'Ana' });
  beto = await crearUsuario({ nombre: 'Beto' });
});
afterEach(() => {
  jest.restoreAllMocks();
  limpiarCache();
});
afterAll(() => pool.end());

describe('inyección SQL', () => {
  test.each([
    "' OR '1'='1",
    "%' UNION SELECT correo, password_hash FROM usuarios -- ",
    "'; DROP TABLE recursos; -- ",
  ])('la búsqueda trata %s como texto: no devuelve todo ni rompe la base', async (q) => {
    const res = await request(app).get('/api/recursos').query({ q }).expect(200);
    expect(res.body.paginacion.total).toBe(0);
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/); // ningún hash de bcrypt
    expect(await (await import('../../src/models/recurso.model.js')).Recurso.contar()).toBe(14);
  });

  test('el comodín % no se usa para listar todo', async () => {
    const res = await request(app).get('/api/recursos').query({ q: '%' }).expect(200);
    expect(res.body.paginacion.total).toBe(0);
  });

  test('inyección en id, filtros y orden se rechaza con 400', async () => {
    await request(app).get('/api/recursos/1%20OR%201=1').expect(400);
    await request(app).get('/api/recursos').query({ nivel: "A1' OR '1'='1" }).expect(400);
    await request(app).get('/api/recursos').query({ orden: 'titulo; DROP TABLE recursos' }).expect(400);
    await request(app).get('/api/recursos').query({ limite: '10; DELETE FROM usuarios' }).expect(400);
  });

  test('inyección en el login no permite entrar', async () => {
    await request(app).post('/api/auth/login').send({ correo: "admin@puente.test' -- ", password: 'x' }).expect(400);
    await request(app).post('/api/auth/login').send({ correo: 'admin@puente.test', password: "' OR '1'='1" }).expect(401);
  });
});

describe('XSS (inyección de scripts)', () => {
  test('un <script> guardado como texto se devuelve como JSON, nunca como HTML', async () => {
    const res = await request(app)
      .post('/api/recursos')
      .set(auth(editora.token))
      .send({
        titulo: '<script>alert("xss")</script>',
        descripcion: '<img src=x onerror=alert(1)> descripción de prueba',
        url: 'https://ejemplo.test/',
        tipo: 'lectura',
        nivel: 'A1',
        habilidad: 'lectura',
      })
      .expect(201);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    // React lo mostrará como texto; además la CSP impide ejecutar scripts en línea
  });

  test('un enlace javascript: no se acepta como URL de recurso', async () => {
    await request(app)
      .post('/api/recursos')
      .set(auth(editora.token))
      .send({ titulo: 'Malicioso', descripcion: 'Intento de enlace peligroso', url: 'javascript:alert(1)', tipo: 'app', nivel: 'A1', habilidad: 'lectura' })
      .expect(400);
  });

  test('las respuestas incluyen CSP y encabezados de seguridad (helmet)', async () => {
    const res = await request(app).get('/api/salud');
    expect(res.headers['content-security-policy']).toMatch(/script-src 'self'/);
    expect(res.headers['content-security-policy']).toMatch(/frame-ancestors 'none'/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('manipulación del JWT', () => {
  test('un token con "alg: none" se rechaza', async () => {
    const sinFirma = jwt.sign({ nombre: 'x', rol: 'admin', ver: 0 }, null, { algorithm: 'none', subject: String(admin.usuario.id), issuer: 'puente-api' });
    await request(app).get('/api/usuarios').set(auth(sinFirma)).expect(401);
  });

  test('un token firmado con otro secreto se rechaza', async () => {
    const falso = jwt.sign({ rol: 'admin', ver: 0 }, 'otro-secreto-cualquiera-de-32-caracteres!!', { subject: String(admin.usuario.id), issuer: 'puente-api' });
    await request(app).get('/api/usuarios').set(auth(falso)).expect(401);
  });

  test('cambiar el rol dentro del token no sirve: el rol se lee de la base', async () => {
    const [cabecera, , firma] = ana.token.split('.');
    const datos = JSON.parse(Buffer.from(ana.token.split('.')[1], 'base64url'));
    const alterado = [cabecera, Buffer.from(JSON.stringify({ ...datos, rol: 'admin' })).toString('base64url'), firma].join('.');
    await request(app).get('/api/usuarios').set(auth(alterado)).expect(401); // la firma ya no coincide
  });

  test('un token expirado se rechaza con un mensaje claro', async () => {
    const vencido = jwt.sign({ ver: 0 }, process.env.JWT_SECRET, { subject: String(ana.usuario.id), issuer: 'puente-api', expiresIn: -10 });
    const res = await request(app).get('/api/favoritos').set(auth(vencido)).expect(401);
    expect(res.body.error.mensaje).toMatch(/expiró/);
  });

  test('un token de otro emisor se rechaza', async () => {
    const otro = jwt.sign({ ver: 0 }, process.env.JWT_SECRET, { subject: String(ana.usuario.id), issuer: 'otra-app' });
    await request(app).get('/api/favoritos').set(auth(otro)).expect(401);
  });
});

describe('autorización y escalada de privilegios', () => {
  test('registrarse con rol admin se rechaza (asignación masiva)', async () => {
    await request(app).post('/api/auth/registro').send({ nombre: 'Malo', correo: 'malo@x.test', password: PASSWORD, rol: 'admin' }).expect(400);
  });

  test.each([
    ['get', '/api/usuarios'],
    ['post', '/api/usuarios'],
    ['patch', '/api/usuarios/1'],
    ['post', '/api/recursos'],
    ['put', '/api/recursos/1'],
    ['delete', '/api/recursos/1'],
  ])('un estudiante recibe 403 en %s %s', async (metodo, ruta) => {
    await request(app)[metodo](ruta).set(auth(ana.token)).send({}).expect(403);
  });

  test.each([
    ['get', '/api/favoritos'],
    ['get', '/api/vocabulario'],
    ['post', '/api/recursos'],
    ['get', '/api/usuarios'],
    ['get', '/api/auth/perfil'],
  ])('sin token, %s %s responde 401', async (metodo, ruta) => {
    await request(app)[metodo](ruta).expect(401);
  });
});

describe('acceso a datos de otra persona (IDOR)', () => {
  test('Beto no puede leer, editar ni borrar el vocabulario de Ana', async () => {
    simularApisExternas();
    const palabra = await request(app).post('/api/vocabulario').set(auth(ana.token)).send({ palabra: 'hello' }).expect(201);
    const id = palabra.body.datos.id;

    const lista = await request(app).get('/api/vocabulario').set(auth(beto.token)).expect(200);
    expect(lista.body.datos).toEqual([]);
    await request(app).put(`/api/vocabulario/${id}`).set(auth(beto.token)).send({ nota: 'hackeado' }).expect(404);
    await request(app).delete(`/api/vocabulario/${id}`).set(auth(beto.token)).expect(404);
    const deAna = await request(app).get('/api/vocabulario').set(auth(ana.token));
    expect(deAna.body.datos[0].nota).toBeNull();
  });
});

describe('fuerza bruta y abuso', () => {
  test('tras 5 contraseñas incorrectas el login se bloquea con 429', async () => {
    // El contador es por IP: se simula una IP propia para que no cuenten los intentos de otras pruebas
    const ip = '203.0.113.7';
    const intentos = [];
    for (let i = 0; i < 5; i++) {
      intentos.push(await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ correo: 'admin@puente.test', password: `Mala${i}1234` }));
    }
    expect(intentos.every((r) => r.status === 401)).toBe(true);
    // Ni con la contraseña correcta: el bloqueo frena al atacante aunque adivine en el sexto intento
    const bloqueado = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ correo: 'admin@puente.test', password: 'AdminPrueba123' });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.headers['retry-after']).toBeDefined();
  });

  test('un cuerpo de más de 20 KB se rechaza (413) y un JSON roto da 400', async () => {
    await request(app).post('/api/auth/login').send({ correo: 'a@b.test', password: 'x'.repeat(25_000) }).expect(413);
    await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"correo": ').expect(400);
  });
});

describe('exposición de información', () => {
  test('ninguna respuesta incluye hashes de contraseña', async () => {
    const respuestas = await Promise.all([
      request(app).get('/api/usuarios').set(auth(admin.token)),
      request(app).get('/api/auth/perfil').set(auth(ana.token)),
      request(app).post('/api/auth/login').send({ correo: 'editora@puente.test', password: 'EditoraPrueba123' }),
    ]);
    for (const r of respuestas) expect(JSON.stringify(r.body)).not.toMatch(/password_hash|\$2[aby]\$/);
  });

  test('rutas para salir de la carpeta pública (path traversal) no exponen archivos', async () => {
    const res = await request(app).get('/../backend/.env');
    expect(res.text).not.toMatch(/JWT_SECRET|DB_PASSWORD/);
  });

  test('CORS no autoriza dominios desconocidos', async () => {
    const res = await request(app).get('/api/recursos').set('Origin', 'https://sitio-malicioso.test');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
