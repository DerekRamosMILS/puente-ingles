// Pruebas unitarias del mapa de permisos por rol.
import { tienePermiso, permisosDe, PERMISOS } from '../../src/utils/permisos.js';

test('el estudiante solo usa favoritos y vocabulario', () => {
  expect(permisosDe('estudiante')).toEqual(['favoritos:gestionar', 'vocabulario:gestionar']);
});

test('el editor crea y edita, pero no elimina ni administra usuarios', () => {
  expect(tienePermiso('editor', 'recursos:crear')).toBe(true);
  expect(tienePermiso('editor', 'recursos:editar')).toBe(true);
  expect(tienePermiso('editor', 'recursos:editar-cualquiera')).toBe(false);
  expect(tienePermiso('editor', 'recursos:eliminar')).toBe(false);
  expect(tienePermiso('editor', 'usuarios:gestionar')).toBe(false);
});

test('el administrador tiene todos los permisos', () => {
  expect(permisosDe('admin')).toEqual(Object.keys(PERMISOS));
});

test('un rol inventado o un permiso inexistente no da acceso', () => {
  expect(permisosDe('superusuario')).toEqual([]);
  expect(tienePermiso('admin', 'permiso:inventado')).toBe(false);
});
