// Etiquetas legibles para los valores que maneja la API
export const NIVELES = {
  A1: 'A1 · Principiante',
  A2: 'A2 · Básico',
  B1: 'B1 · Intermedio',
  B2: 'B2 · Intermedio alto',
  C1: 'C1 · Avanzado',
  C2: 'C2 · Dominio',
};
export const HABILIDADES = {
  escucha: 'Escucha',
  lectura: 'Lectura',
  escritura: 'Escritura',
  conversacion: 'Conversación',
  gramatica: 'Gramática',
  vocabulario: 'Vocabulario',
};
export const TIPOS = {
  curso: 'Curso',
  video: 'Video',
  podcast: 'Podcast',
  lectura: 'Lectura',
  ejercicios: 'Ejercicios',
  app: 'App',
  herramienta: 'Herramienta',
};
export const ORDENES = { nivel: 'Por nivel', titulo: 'Título (A-Z)', recientes: 'Más recientes', duracion: 'Más cortos' };
export const ROLES = { estudiante: 'Estudiante', editor: 'Editor', admin: 'Administrador' };
export const CATEGORIAS = {
  noun: 'sustantivo',
  verb: 'verbo',
  adjective: 'adjetivo',
  adverb: 'adverbio',
  interjection: 'interjección',
  pronoun: 'pronombre',
  preposition: 'preposición',
  conjunction: 'conjunción',
};
export const grupoNivel = (nivel) => (nivel ?? 'A')[0].toLowerCase();
