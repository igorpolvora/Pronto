import type { FastifyInstance } from 'fastify'
import { prisma } from '../../lib/prisma.js'

export async function pendenciasRoutes(app: FastifyInstance) {
  app.get('/pendencias', async () => {
    return prisma.pendencia.findMany({
      where: { status: { not: 'concluida' } },
      orderBy: { criadoEm: 'desc' },
      include: {
        setorDestino: { select: { nome: true } },
        espaco: { select: { nome: true } },
        criadoPor: { select: { nome: true } },
        responsavel: { select: { nome: true } },
      },
    })
  })
}