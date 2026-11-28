// Pruebas unitarias de los middlewares de validación (req/res/next simulados).
import { jest } from '@jest/globals';
import {
  validarRecurso,
  validarRegistroPublico,
  validarFiltrosRecursos,
  validarId,
  validarCambioAcceso,
  validarPalabra,
} from '../../src/middleware/validacion.middleware.js';

function ejecutar(middleware, req) {
  const next = jest.fn();
  // Se completa el MISMO objeto req: el middleware le agrega datosValidados, filtros, etc.
  req.body ??= {};
  req.query ??= {};
  req.params ??= {};
  middleware(req, {}, next);
  const error = next.mock.calls[0][0];
  return { error, next };
}

const recursoValido = {
  titulo: 'BBC Learning English',
  descripcion: 'Lecciones y podcasts gratuitos para todos los niveles.',
  url: 'https://www.bbc.co.uk/learningenglish',
  tipo: 'podcast',
  nivel: 'B1',
  habilidad: 'escucha',
};

describe('validarRecurso', () => {
  test('acepta un recurso válido y descarta campos que no están en la lista blanca', () => {
    const req = { body: { ...recursoValido, creado_por: 99, id: 5 } };
    const { error } = ejecutar(validarRecurso, req);
    expect(error).toBeUndefined();
    expect(req.datosValidados).not.toHaveProperty('creado_por');
    expect(req.datosValidados).not.toHaveProperty('id');
  });

  test('responde 400 con un mensaje por cada campo inválido', () => {
    const { error } = ejecutar(validarRecurso, { body: { titulo: 'x', url: 'javascript:alert(1)', nivel: 'Z9' } });
    expect(error.estado).toBe(400);
    expect(Object.keys(error.detalles)).toEqual(expect.arrayContaining(['titulo', 'descripcion', 'url', 'tipo', 'nivel', 'habilidad']));
  });
});

describe('validarRegistroPublico', () => {
  test('siempre asigna el rol estudiante', () => {
    const req = { body: { nombre: 'Ana López', correo: 'ANA@Correo.test', password: 'Segura123' } };
    expect(ejecutar(validarRegistroPublico, req).error).toBeUndefined();
    expect(req.datosValidados).toEqual({ nombre: 'Ana López', correo: 'ana@correo.test', password: 'Segura123', rol: 'estudiante' });
  });

  test('rechaza intentar elegir el rol al registrarse (escalada de privilegios)', () => {
    const { error } = ejecutar(validarRegistroPublico, {
      body: { nombre: 'Ana', correo: 'ana@correo.test', password: 'Segura123', rol: 'admin' },
    });
    expect(error.estado).toBe(400);
    expect(error.detalles.campos).toMatch(/rol/);
  });

  test('rechaza nombres con etiquetas HTML y contraseñas débiles', () => {
    const { error } = ejecutar(validarRegistroPublico, {
      body: { nombre: '<script>alert(1)</script>', correo: 'x@y.test', password: '12345678' },
    });
    expect(Object.keys(error.detalles)).toEqual(expect.arrayContaining(['nombre', 'password']));
  });
});

describe('validarFiltrosRecursos', () => {
  test('arma filtros y paginación válidos', () => {
    const req = { query: { nivel: 'A1', q: '  podcast ', orden: 'titulo', pagina: '2', limite: '6' } };
    expect(ejecutar(validarFiltrosRecursos, req).error).toBeUndefined();
    expect(req.filtros).toMatchObject({ nivel: 'A1', q: 'podcast', mios: false });
    expect(req.paginacion).toEqual({ pagina: 2, limite: 6, offset: 6, orden: 'titulo' });
  });

  test('un orden fuera de la lista blanca no llega al SQL', () => {
    const { error } = ejecutar(validarFiltrosRecursos, { query: { orden: 'titulo; DROP TABLE recursos' } });
    expect(error.detalles).toHaveProperty('orden');
  });
});

test('validarId rechaza ids que no son enteros positivos', () => {
  for (const id of ['0', '-3', '1 OR 1=1', 'abc', '99999999999']) {
    expect(ejecutar(validarId(), { params: { id } }).error.estado).toBe(400);
  }
});

test('validarCambioAcceso solo permite rol y activo', () => {
  expect(ejecutar(validarCambioAcceso, { body: { rol: 'editor', password_hash: 'x' } }).error.estado).toBe(400);
  expect(ejecutar(validarCambioAcceso, { body: { activo: 'no' } }).error.detalles).toHaveProperty('activo');
  expect(ejecutar(validarCambioAcceso, { body: { activo: false } }).error).toBeUndefined();
});

test('validarPalabra normaliza y rechaza caracteres peligrosos', () => {
  const req = { params: { palabra: '  Ice   Cream ' } };
  expect(ejecutar(validarPalabra, req).error).toBeUndefined();
  expect(req.params.palabra).toBe('ice cream');
  for (const palabra of ['../etc/passwd', 'hola123', '<b>x</b>', 'a'.repeat(41)]) {
    expect(ejecutar(validarPalabra, { params: { palabra } }).error.estado).toBe(400);
  }
});
