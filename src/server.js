import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import scanRoutes from './routes/scan.routes.js';
import menuRoutes from './routes/menu.routes.js';

const fastify = Fastify({ logger: true });

await fastify.register(cors, {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
});

await fastify.register(multipart, {
  limits: { fileSize: 5 * 1024 * 1024 },
});

fastify.get('/api/health', async () => {
  return { status: 'ok', message: 'Backend Fastify Jaga Kita aktif' };
});

await fastify.register(scanRoutes);
await fastify.register(menuRoutes);

const port = Number(process.env.PORT) || 3000;

try {
  await fastify.listen({ port, host: '0.0.0.0' });
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}

