import Database from 'better-sqlite3';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// DATA_DIR es donde viven la base de datos y las fotos.
// En la Raspberry apunta esto a un SSD por USB (ver README).
export const DATA_DIR = process.env.DATA_DIR || join(__dirname, '..', 'data');
export const FOTOS_DIR = join(DATA_DIR, 'fotos');

mkdirSync(FOTOS_DIR, { recursive: true });

const db = new Database(join(DATA_DIR, 'recetario.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Ejecuta el esquema (idempotente gracias a IF NOT EXISTS).
const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

export default db;
