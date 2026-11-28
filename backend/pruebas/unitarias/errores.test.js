// Pruebas unitarias del middleware personalizado de manejo de errores.
import { jest } from '@jest/globals';
import { manejarErrores, rutaNoEncontrada } from '../../src/middleware/errores.middleware.js';
import { ErrorApi } from '../../src/utils/ErrorApi.js';

function responder(error) {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  manejarErrores(error, { method: 'GET', originalUrl: '/api/x' }, res, jest.fn());
  return { estado: res.status.mock.calls[0][0], cuerpo: res.json.mock.calls[0][0] };
}

test('ErrorApi conserva código, mensaje y detalles con el formato estándar', () => {
  expect(responder(ErrorApi.solicitudInvalida('Mal', { campo: 'x' }))).toEqual({
    estado: 400,
    cuerpo: { ok: false, error: { estado: 400, mensaje: 'Mal', detalles: { campo: 'x' } } },
  });
});

test.each([
  [{ type: 'entity.parse.failed' }, 400],
  [{ type: 'entity.too.large' }, 413],
  [{ code: 'ER_DUP_ENTRY' }, 409],
  [{ code: 'ER_DATA_TOO_LONG' }, 400],
  [{ code: 'ECONNREFUSED' }, 503],
])('traduce %o a %i', (error, estado) => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(responder(Object.assign(new Error('x'), error)).estado).toBe(estado);
});

test('un error inesperado responde 500 y se registra en consola para depurarlo', () => {
  const espia = jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(responder(new Error('fallo interno')).estado).toBe(500);
  expect(espia).toHaveBeenCalled();
});

test('rutaNoEncontrada genera un 404 con el método y la ruta', () => {
  const next = jest.fn();
  rutaNoEncontrada({ method: 'DELETE', originalUrl: '/api/nada' }, {}, next);
  expect(next.mock.calls[0][0]).toMatchObject({ estado: 404, message: 'La ruta DELETE /api/nada no existe.' });
});
