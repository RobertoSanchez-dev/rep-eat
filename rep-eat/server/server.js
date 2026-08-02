import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyMultipart from '@fastify/multipart';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FOTOS_DIR } from './db.js';
import recipeRoutes from './routes/recipes.js';
import restaurantRoutes from './routes/restaurants.js';
import photoRoutes from './routes/photos.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0'; // 0.0.0.0 para que sea accesible en la red / Tailscale

const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });

await app.register(fastifyMultipart, {
  limits: { fileSize: 25 * 1024 * 1024 }, // fotos de móvil hasta 25 MB antes de comprimir
});

// Sirve las fotos guardadas (se comprimen al subir).
await app.register(fastifyStatic, {
  root: FOTOS_DIR,
  prefix: '/fotos/',
  decorateReply: false,
});

// Sirve el frontend (PWA) desde /public.
await app.register(fastifyStatic, {
  root: join(__dirname, '..', 'public'),
  prefix: '/',
});

await app.register(recipeRoutes);
await app.register(restaurantRoutes);
await app.register(photoRoutes);

app.get('/api/health', async () => ({ ok: true, ts: new Date().toISOString() }));

try {
  await app.listen({ port: PORT, host: HOST });
  app.log.info(`Recetario en marcha en http://${HOST}:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
