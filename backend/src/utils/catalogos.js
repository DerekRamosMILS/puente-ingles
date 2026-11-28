// Valores permitidos para los campos de tipo lista.
// Coinciden con los ENUM de db/schema.sql.
export const TIPOS = ['curso', 'video', 'podcast', 'lectura', 'ejercicios', 'app', 'herramienta'];
export const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const HABILIDADES = ['escucha', 'lectura', 'escritura', 'conversacion', 'gramatica', 'vocabulario'];
export const ROLES = ['admin', 'editor', 'estudiante'];

// Órdenes permitidos en GET /api/recursos. Nunca se concatena lo que manda el cliente:
// la clave se busca en esta lista blanca y se usa el SQL que tiene asociado.
export const ORDENES_RECURSOS = {
  nivel: "FIELD(r.nivel, 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'), r.titulo",
  titulo: 'r.titulo',
  recientes: 'r.creado_en DESC, r.id DESC',
  duracion: 'r.duracion_min IS NULL, r.duracion_min, r.titulo',
};
