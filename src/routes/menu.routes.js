import { bahan } from '../data/bahanMenu.js'
import { rencanakanMenu } from '../services/perencanaMenu.js'
import { pasarWfp } from '../services/pasarWfp.js'

export default async function menuRoutes(fastify) {
  fastify.get('/api/menu/katalog', async () => ({ bahan }))
  fastify.get('/api/menu/pasar', async () => ({ pasar: pasarWfp }))
  fastify.post('/api/menu/rekomendasi', async (request, reply) => {
    try {
      return rencanakanMenu(request.body)
    } catch (err) {
      return reply.code(400).send({ message: err.message })
    }
  })
}

