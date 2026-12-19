import type { FastifyInstance } from 'fastify'
import { prisma } from '../../lib/prisma.js'
import { AppError } from '../../lib/errors.js'

export async function setoresRoutes(app: FastifyInstance) {
  // porteiro: mesmo das pendências
  app.addHook('onRequest', async (request) => {
    try {
      await request.jwtVerify()
    } catch {
      throw new AppError(401, 'Não autenticado')
    }
  })

  // LISTAR setores do hotel de quem está logado
  app.get('/setores', async (request) => {
    return prisma.setor.findMany({
      where: { hotelId: request.user.hotelId },
      select: { id: true, nome: true },
      orderBy: { nome: 'asc' },
    })
  })
}