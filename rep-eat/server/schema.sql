-- Esquema de la base de datos. Se ejecuta al arrancar si las tablas no existen.
PRAGMA journal_mode = WAL;      -- mejor rendimiento y menos corrupción
PRAGMA foreign_keys = ON;

-- ============ RECETAS ============
CREATE TABLE IF NOT EXISTS recetas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT NOT NULL,
  etiquetas     TEXT DEFAULT '',            -- separadas por comas
  ingredientes  TEXT DEFAULT '',
  pasos         TEXT DEFAULT '',
  estado        TEXT NOT NULL DEFAULT 'probando',  -- 'probando' | 'final'
  creada        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cada vez que cocinas la receta: aquí vive la nota y las mejoras.
CREATE TABLE IF NOT EXISTS cocinados (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  receta_id   INTEGER NOT NULL REFERENCES recetas(id) ON DELETE CASCADE,
  fecha       TEXT NOT NULL DEFAULT (datetime('now')),
  nota        INTEGER,                       -- 1..10
  comentarios TEXT DEFAULT '',
  mejoras     TEXT DEFAULT ''                -- ideas para la próxima vez
);

-- ============ RESTAURANTES ============
CREATE TABLE IF NOT EXISTS restaurantes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT NOT NULL,
  ciudad        TEXT DEFAULT '',
  tipo_cocina   TEXT DEFAULT '',
  etiquetas     TEXT DEFAULT '',
  nota_global   INTEGER,                     -- top personal opcional (1..10), null = usar media
  creado        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS visitas (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurante_id     INTEGER NOT NULL REFERENCES restaurantes(id) ON DELETE CASCADE,
  fecha              TEXT NOT NULL DEFAULT (datetime('now')),
  nota               INTEGER,                -- 1..10
  platos             TEXT DEFAULT '',
  comentarios        TEXT DEFAULT '',
  precio_por_persona REAL
);

-- ============ FOTOS (comunes a todo) ============
CREATE TABLE IF NOT EXISTS fotos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_padre   TEXT NOT NULL,                -- 'cocinado' | 'visita' | 'receta' | 'restaurante'
  padre_id     INTEGER NOT NULL,
  archivo      TEXT NOT NULL,                -- nombre del fichero en /data/fotos
  miniatura    TEXT NOT NULL,
  creada       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cocinados_receta ON cocinados(receta_id);
CREATE INDEX IF NOT EXISTS idx_visitas_rest     ON visitas(restaurante_id);
CREATE INDEX IF NOT EXISTS idx_fotos_padre      ON fotos(tipo_padre, padre_id);
