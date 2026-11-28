// Autorización por permisos: cada acción de la aplicación tiene un permiso y cada permiso
// lista los roles que lo tienen. Las rutas piden un permiso (requierePermiso('recursos:eliminar'))
// en lugar de nombrar roles sueltos, así cambiar una regla es tocar UNA línea.
//
//  Sección de la app        estudiante   editor   admin
//  Catálogo y diccionario       ✔          ✔        ✔     (también sin cuenta)
//  Favoritos y vocabulario      ✔          ✔        ✔
//  Panel editorial              ✖          ✔        ✔     (crear y editar recursos propios)
//  Editar recursos de otros     ✖          ✖        ✔
//  Eliminar recursos            ✖          ✖        ✔
//  Gestión de usuarios          ✖          ✖        ✔
export const PERMISOS = Object.freeze({
  'favoritos:gestionar': ['estudiante', 'editor', 'admin'],
  'vocabulario:gestionar': ['estudiante', 'editor', 'admin'],
  'panel:ver': ['editor', 'admin'],
  'recursos:crear': ['editor', 'admin'],
  'recursos:editar': ['editor', 'admin'],
  'recursos:editar-cualquiera': ['admin'],
  'recursos:eliminar': ['admin'],
  'usuarios:gestionar': ['admin'],
});

export function tienePermiso(rol, permiso) {
  return (PERMISOS[permiso] ?? []).includes(rol);
}

// Lista de permisos de un rol: el frontend la usa para mostrar u ocultar secciones
export function permisosDe(rol) {
  return Object.keys(PERMISOS).filter((permiso) => tienePermiso(rol, permiso));
}
