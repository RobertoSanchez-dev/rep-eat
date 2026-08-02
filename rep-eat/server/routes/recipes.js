import db from '../db.js';
import { fotosDe } from './photos.js';

export default async function recipeRoutes(fastify) {
  // --- Listar recetas (con su última nota y nº de veces cocinada) ---
  fastify.get('/api/recetas', async () => {
    const recetas = db.prepare(`
      SELECT r.*,
             (SELECT COUNT(*) FROM cocinados c WHERE c.receta_id = r.id) AS veces,
             (SELECT nota FROM cocinados c WHERE c.receta_id = r.id ORDER BY fecha DESC, id DESC LIMIT 1) AS ultima_nota,
             (SELECT MAX(fecha) FROM cocinados c WHERE c.receta_id = r.id) AS ultima_fecha
      FROM recetas r
      ORDER BY r.creada DESC
    `).all();
    return recetas;
  });

  // --- Una receta con su historial de cocinados ---
  fastify.get('/api/recetas/:id', async (req, reply) => {
    const receta = db.prepare('SELECT * FROM recetas WHERE id = ?').get(req.params.id);
    if (!receta) return reply.code(404).send({ error: 'Receta no encontrada' });

    const cocinados = db.prepare(
      'SELECT * FROM cocinados WHERE receta_id = ? ORDER BY fecha DESC, id DESC'
    ).all(receta.id);

    for (const c of cocinados) c.fotos = fotosDe('cocinado', c.id);
    return { ...receta, cocinados };
  });

  // --- Crear receta ---
  fastify.post('/api/recetas', async (req, reply) => {
    const { nombre, etiquetas = '', ingredientes = '', pasos = '', estado = 'probando' } = req.body || {};
    if (!nombre || !nombre.trim()) return reply.code(400).send({ error: 'La receta necesita un nombre' });

    const info = db.prepare(
      'INSERT INTO recetas (nombre, etiquetas, ingredientes, pasos, estado) VALUES (?, ?, ?, ?, ?)'
    ).run(nombre.trim(), etiquetas, ingredientes, pasos, estado);
    return reply.code(201).send({ id: info.lastInsertRowid });
  });

  // --- Editar receta (nombre, ingredientes, estado final/probando...) ---
  fastify.put('/api/recetas/:id', async (req, reply) => {
    const receta = db.prepare('SELECT * FROM recetas WHERE id = ?').get(req.params.id);
    if (!receta) return reply.code(404).send({ error: 'Receta no encontrada' });

    const { nombre, etiquetas, ingredientes, pasos, estado } = req.body || {};
    db.prepare(`
      UPDATE recetas SET nombre = ?, etiquetas = ?, ingredientes = ?, pasos = ?, estado = ?
      WHERE id = ?
    `).run(
      nombre ?? receta.nombre,
      etiquetas ?? receta.etiquetas,
      ingredientes ?? receta.ingredientes,
      pasos ?? receta.pasos,
      estado ?? receta.estado,
      receta.id
    );
    return { ok: true };
  });

  fastify.delete('/api/recetas/:id', async (req) => {
    db.prepare('DELETE FROM recetas WHERE id = ?').run(req.params.id);
    return { ok: true };
  });

  // --- Registrar un cocinado (el bucle: nota + mejoras) ---
  fastify.post('/api/recetas/:id/cocinados', async (req, reply) => {
    const receta = db.prepare('SELECT id FROM recetas WHERE id = ?').get(req.params.id);
    if (!receta) return reply.code(404).send({ error: 'Receta no encontrada' });

    const { nota, comentarios = '', mejoras = '', fecha } = req.body || {};
    const info = db.prepare(`
      INSERT INTO cocinados (receta_id, nota, comentarios, mejoras, fecha)
      VALUES (?, ?, ?, ?, COALESCE(?, datetime('now')))
    `).run(receta.id, nota ?? null, comentarios, mejoras, fecha || null);
    return reply.code(201).send({ id: info.lastInsertRowid });
  });

  fastify.delete('/api/cocinados/:id', async (req) => {
    db.prepare('DELETE FROM cocinados WHERE id = ?').run(req.params.id);
    return { ok: true };
  });
}
