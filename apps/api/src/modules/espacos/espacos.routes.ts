import type { FastifyInstance } from 'fastify'
import { prisma } from '../../lib/prisma.js'
import { AppError } from '../../lib/errors.js'

export async function espacosRoutes(app: FastifyInstance) {
  // porteiro: mesmo dos setores
  app.addHook('onRequest', async (request) => {
    try {
      await request.jwtVerify()
    } catch {
      throw new AppError(401, 'Não autenticado')
    }
  })

  // LISTAR espaços (quartos, auditórios...) do hotel de quem está logado
  app.get('/espacos', async (request) => {
    return prisma.espaco.findMany({
      where: { hotelId: request.user.hotelId },
      select: { id: true, nome: true, tipo: true },
      orderBy: { nome: 'asc' },
    })
  })
}
