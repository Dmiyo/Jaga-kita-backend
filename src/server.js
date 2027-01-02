import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import scanRoutes from './routes/scan.routes.js';
import menuRoutes from './routes/menu.routes.js';
import waterRoutes from './routes/water.routes.js';

const fastify = Fastify({ logger: true });

await fastify.register(cors, { origin: true });
await fastify.register(multipart);

fastify.get('/api/health', async () => ({ status: 'ok', message: 'Backend Fastify Jaga Kita aktif' }));

await fastify.register(scanRoutes);
await fastify.register(menuRoutes);
await fastify.register(waterRoutes);

const port = Number(process.env.PORT) || 3000;

try {
  await fastify.listen({ port, host: '0.0.0.0' });
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}


