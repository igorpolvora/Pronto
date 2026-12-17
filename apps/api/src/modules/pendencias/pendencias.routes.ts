import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

const criarPendenciaSchema = z.object({
  titulo: z.string().trim().min(3).max(150),
  descricao: z.string().max(2000).optional(),
  categoria: z.enum(['manutencao', 'limpeza', 'achados_perdidos', 'hospede', 'outro']),
  prioridade: z.enum(['baixa', 'normal', 'urgente']).default('normal'),
  setorDestinoId: z.number().int().positive(),
  espacoId: z.number().int().positive().optional(),
  criadoPorId: z.number().int().positive(), // ⚠️ TEMPORÁRIO: virá do login
})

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

  app.post('/pendencias', async (request, reply) => {
    // 1. valida o formato
    const resultado = criarPendenciaSchema.safeParse(request.body)
    if (!resultado.success) {
      return reply.status(400).send({ erro: 'Dados inválidos', detalhes: resultado.error.issues })
    }
    const dados = resultado.data

    // 2. valida a regra de negócio: o autor existe e está ativo?
    const autor = await prisma.funcionario.findUnique({ where: { id: dados.criadoPorId } })
    if (!autor || !autor.ativo) {
      return reply.status(400).send({ erro: 'Funcionário inválido ou inativo' })
    }

    // 3. cria a pendência + a primeira linha do histórico
    const pendencia = await prisma.pendencia.create({
      data: {
        ...dados,
        hotelId: autor.hotelId,
        historico: { create: { acao: 'criou', statusNovo: 'aberta', funcionarioId: autor.id } },
      },
    })

    return reply.status(201).send(pendencia)
  })
}