import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import db from '../db.js';
import { FOTOS_DIR } from '../db.js';

const TIPOS = new Set(['cocinado', 'visita', 'receta', 'restaurante']);

// Helper reutilizable: devuelve las fotos de un elemento con sus URLs.
export function fotosDe(tipo, padreId) {
  return db.prepare(
    'SELECT id, archivo, miniatura FROM fotos WHERE tipo_padre = ? AND padre_id = ? ORDER BY id'
  ).all(tipo, padreId).map((f) => ({
    id: f.id,
    url: `/fotos/${f.archivo}`,
    thumb: `/fotos/${f.miniatura}`,
  }));
}

export default async function photoRoutes(fastify) {
  // Sube una foto y la asocia a un cocinado/visita/etc.
  // multipart: campo de archivo "foto", campos de texto "tipo_padre" y "padre_id".
  fastify.post('/api/fotos', async (req, reply) => {
    const parts = req.parts();
    let tipo, padreId, fileBuffer;

    for await (const part of parts) {
      if (part.type === 'file') {
        fileBuffer = await part.toBuffer();
      } else if (part.fieldname === 'tipo_padre') {
        tipo = part.value;
      } else if (part.fieldname === 'padre_id') {
        padreId = Number(part.value);
      }
    }

    if (!fileBuffer) return reply.code(400).send({ error: 'Falta la imagen' });
    if (!TIPOS.has(tipo)) return reply.code(400).send({ error: 'tipo_padre no válido' });
    if (!padreId) return reply.code(400).send({ error: 'Falta padre_id' });

    const base = randomUUID();
    const archivo = `${base}.webp`;
    const miniatura = `${base}_thumb.webp`;

    // Redimensiona: máx 1600px lado largo para la grande, 400px para la miniatura.
    // Convierte a WebP para ahorrar espacio en la Pi.
    await sharp(fileBuffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 }).toFile(join(FOTOS_DIR, archivo));
    await sharp(fileBuffer).rotate().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 70 }).toFile(join(FOTOS_DIR, miniatura));

    const info = db.prepare(
      'INSERT INTO fotos (tipo_padre, padre_id, archivo, miniatura) VALUES (?, ?, ?, ?)'
    ).run(tipo, padreId, archivo, miniatura);

    return reply.code(201).send({ id: info.lastInsertRowid, url: `/fotos/${archivo}`, thumb: `/fotos/${miniatura}` });
  });

  fastify.delete('/api/fotos/:id', async (req) => {
    const foto = db.prepare('SELECT * FROM fotos WHERE id = ?').get(req.params.id);
    if (foto) {
      await unlink(join(FOTOS_DIR, foto.archivo)).catch(() => {});
      await unlink(join(FOTOS_DIR, foto.miniatura)).catch(() => {});
      db.prepare('DELETE FROM fotos WHERE id = ?').run(foto.id);
    }
    return { ok: true };
  });
}
