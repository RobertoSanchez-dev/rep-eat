import db from '../db.js';
import { fotosDe } from './photos.js';

export default async function restaurantRoutes(fastify) {
  // --- Listar restaurantes rankeados ---
  // Orden: nota_global si existe (top curado), si no la media de las visitas.
  fastify.get('/api/restaurantes', async () => {
    const rest = db.prepare(`
      SELECT r.*,
             (SELECT COUNT(*) FROM visitas v WHERE v.restaurante_id = r.id) AS visitas_n,
             (SELECT ROUND(AVG(nota), 1) FROM visitas v WHERE v.restaurante_id = r.id) AS media,
             (SELECT MAX(fecha) FROM visitas v WHERE v.restaurante_id = r.id) AS ultima_visita
      FROM restaurantes r
    `).all();

    // Ranking: usa nota_global manual si está, si no la media.
    rest.sort((a, b) => {
      const na = a.nota_global ?? a.media ?? -1;
      const nb = b.nota_global ?? b.media ?? -1;
      return nb - na;
    });
    return rest;
  });

  fastify.get('/api/restaurantes/:id', async (req, reply) => {
    const rest = db.prepare('SELECT * FROM restaurantes WHERE id = ?').get(req.params.id);
    if (!rest) return reply.code(404).send({ error: 'Restaurante no encontrado' });

    const visitas = db.prepare(
      'SELECT * FROM visitas WHERE restaurante_id = ? ORDER BY fecha DESC, id DESC'
    ).all(rest.id);
    for (const v of visitas) v.fotos = fotosDe('visita', v.id);
    return { ...rest, visitas };
  });

  fastify.post('/api/restaurantes', async (req, reply) => {
    const { nombre, ciudad = '', tipo_cocina = '', etiquetas = '', nota_global } = req.body || {};
    if (!nombre || !nombre.trim()) return reply.code(400).send({ error: 'El restaurante necesita un nombre' });

    const info = db.prepare(
      'INSERT INTO restaurantes (nombre, ciudad, tipo_cocina, etiquetas, nota_global) VALUES (?, ?, ?, ?, ?)'
    ).run(nombre.trim(), ciudad, tipo_cocina, etiquetas, nota_global ?? null);
    return reply.code(201).send({ id: info.lastInsertRowid });
  });

  fastify.put('/api/restaurantes/:id', async (req, reply) => {
    const rest = db.prepare('SELECT * FROM restaurantes WHERE id = ?').get(req.params.id);
    if (!rest) return reply.code(404).send({ error: 'Restaurante no encontrado' });

    const { nombre, ciudad, tipo_cocina, etiquetas, nota_global } = req.body || {};
    db.prepare(`
      UPDATE restaurantes SET nombre = ?, ciudad = ?, tipo_cocina = ?, etiquetas = ?, nota_global = ?
      WHERE id = ?
    `).run(
      nombre ?? rest.nombre,
      ciudad ?? rest.ciudad,
      tipo_cocina ?? rest.tipo_cocina,
      etiquetas ?? rest.etiquetas,
      nota_global === undefined ? rest.nota_global : nota_global,
      rest.id
    );
    return { ok: true };
  });

  fastify.delete('/api/restaurantes/:id', async (req) => {
    db.prepare('DELETE FROM restaurantes WHERE id = ?').run(req.params.id);
    return { ok: true };
  });

  // --- Registrar una visita ---
  fastify.post('/api/restaurantes/:id/visitas', async (req, reply) => {
    const rest = db.prepare('SELECT id FROM restaurantes WHERE id = ?').get(req.params.id);
    if (!rest) return reply.code(404).send({ error: 'Restaurante no encontrado' });

    const { nota, platos = '', comentarios = '', precio_por_persona, fecha } = req.body || {};
    const info = db.prepare(`
      INSERT INTO visitas (restaurante_id, nota, platos, comentarios, precio_por_persona, fecha)
      VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
    `).run(rest.id, nota ?? null, platos, comentarios, precio_por_persona ?? null, fecha || null);
    return reply.code(201).send({ id: info.lastInsertRowid });
  });

  fastify.delete('/api/visitas/:id', async (req) => {
    db.prepare('DELETE FROM visitas WHERE id = ?').run(req.params.id);
    return { ok: true };
  });
}
