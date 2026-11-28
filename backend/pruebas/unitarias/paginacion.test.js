// Pruebas unitarias de la paginación (función pura, sin base de datos).
import { leerPaginacion, armarPaginacion } from '../../src/utils/paginacion.js';

describe('leerPaginacion', () => {
  test('sin parámetros usa página 1 y el límite por defecto', () => {
    expect(leerPaginacion({}, { limitePorDefecto: 12 })).toEqual({ pagina: 1, limite: 12, offset: 0 });
  });

  test('calcula el desplazamiento (offset) de la página pedida', () => {
    expect(leerPaginacion({ pagina: '3', limite: '10' })).toEqual({ pagina: 3, limite: 10, offset: 20 });
  });

  test.each([
    ['0', 'pagina'],
    ['-1', 'pagina'],
    ['2abc', 'pagina'], // parseInt('2abc') daría 2: aquí se rechaza
    ['1.5', 'pagina'],
  ])('rechaza pagina=%s', (valor, campo) => {
    expect(leerPaginacion({ pagina: valor }).errores).toHaveProperty(campo);
  });

  test('rechaza un límite mayor al máximo (evita pedir toda la tabla de golpe)', () => {
    expect(leerPaginacion({ limite: '500' }, { limiteMaximo: 50 }).errores).toHaveProperty('limite');
  });

  test('rechaza límite 0 en lugar de cambiarlo en silencio por el valor por defecto', () => {
    expect(leerPaginacion({ limite: '0' }).errores).toHaveProperty('limite');
  });
});

describe('armarPaginacion', () => {
  test('metadatos de una página intermedia', () => {
    expect(armarPaginacion({ pagina: 2, limite: 5, total: 14 })).toEqual({
      pagina: 2,
      limite: 5,
      total: 14,
      totalPaginas: 3,
      hayAnterior: true,
      haySiguiente: true,
    });
  });

  test('sin resultados hay 1 página y no hay siguiente', () => {
    expect(armarPaginacion({ pagina: 1, limite: 10, total: 0 })).toMatchObject({ totalPaginas: 1, haySiguiente: false });
  });
});
