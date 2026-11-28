-- ============================================================
--  Puente · Esquema de la base de datos (MySQL 8 o superior)
--  Se ejecuta automáticamente al arrancar el servidor
--  (DB_AUTO_INIT=true) o con: npm run db:init
--  Las columnas nuevas de la entrega final (rol estudiante, activo,
--  version_token) se agregan con migraciones en inicializarBD.js
-- ============================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(80)  NOT NULL,
  correo        VARCHAR(120) NOT NULL,
  password_hash CHAR(60)     NOT NULL,
  rol           ENUM('admin', 'editor', 'estudiante') NOT NULL DEFAULT 'estudiante',
  activo        BOOLEAN      NOT NULL DEFAULT TRUE,
  version_token INT UNSIGNED NOT NULL DEFAULT 0,
  creado_en     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_usuarios_correo UNIQUE (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recursos (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  titulo          VARCHAR(120) NOT NULL,
  descripcion     VARCHAR(500) NOT NULL,
  url             VARCHAR(255) NOT NULL,
  tipo            ENUM('curso', 'video', 'podcast', 'lectura', 'ejercicios', 'app', 'herramienta') NOT NULL,
  nivel           ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2') NOT NULL,
  habilidad       ENUM('escucha', 'lectura', 'escritura', 'conversacion', 'gramatica', 'vocabulario') NOT NULL,
  duracion_min    SMALLINT UNSIGNED NULL,
  requiere_cuenta BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_por      INT UNSIGNED NULL,
  creado_en       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_recursos_usuario FOREIGN KEY (creado_por)
    REFERENCES usuarios (id) ON DELETE SET NULL,
  INDEX idx_recursos_nivel (nivel),
  INDEX idx_recursos_habilidad (habilidad)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Recursos que cada estudiante guarda como favoritos (relación N:M)
CREATE TABLE IF NOT EXISTS favoritos (
  usuario_id INT UNSIGNED NOT NULL,
  recurso_id INT UNSIGNED NOT NULL,
  creado_en  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, recurso_id),
  CONSTRAINT fk_favoritos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_favoritos_recurso FOREIGN KEY (recurso_id) REFERENCES recursos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Palabras que cada estudiante guarda desde el diccionario (datos de la API externa)
CREATE TABLE IF NOT EXISTS vocabulario (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  palabra    VARCHAR(40)  NOT NULL,
  fonetica   VARCHAR(80)  NULL,
  categoria  VARCHAR(30)  NULL,
  definicion VARCHAR(500) NOT NULL,
  ejemplo    VARCHAR(300) NULL,
  traduccion VARCHAR(120) NULL,
  audio_url  VARCHAR(255) NULL,
  nota       VARCHAR(200) NULL,
  creado_en  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_vocabulario_palabra UNIQUE (usuario_id, palabra),
  CONSTRAINT fk_vocabulario_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
