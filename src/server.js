import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import scanRoutes from './routes/scan.routes.js';
import waterRoutes from './routes/water.routes.js';

const fastify = Fastify({ logger: true });

await fastify.register(cors, { origin: true });
await fastify.register(multipart);

await fastify.register(scanRoutes);
await fastify.register(waterRoutes);

const port = Number(process.env.PORT) || 3000;
await fastify.listen({ port, host: '0.0.0.0' });
