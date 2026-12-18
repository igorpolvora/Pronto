import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { AppError } from '../../lib/errors.js'

const criarPendenciaSchema = z.object({
  titulo: z.string().trim().min(3).max(150),
  descricao: z.string().max(2000).optional(),
  categoria: z.enum(['manutencao', 'limpeza', 'achados_perdidos', 'hospede', 'outro']),
  prioridade: z.enum(['baixa', 'normal', 'urgente']).default('normal'),
  setorDestinoId: z.number().int().positive(),
  espacoId: z.number().int().positive().optional(),
  criadoPorId: z.number().int().positive(), // ⚠️ TEMPORÁRIO: virá do login
})

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

const assumirSchema = z.object({
  funcionarioId: z.number().int().positive(), // ⚠️ TEMPORÁRIO: virá do login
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


  app.patch('/pendencias/:id/assumir', async (request, reply) => {
    const params = idParamSchema.safeParse(request.params)
    const body = assumirSchema.safeParse(request.body)
    if (!params.success || !body.success) {
      return reply.status(400).send({ erro: 'Dados inválidos' })
    }
    const { id } = params.data
    const { funcionarioId } = body.data

    // regras de negócio
    const pendencia = await prisma.pendencia.findUnique({ where: { id } })
    if (!pendencia) {
      return reply.status(404).send({ erro: 'Pendência não encontrada' })
    }
    if (pendencia.responsavelId || pendencia.status === 'concluida') {
      return reply.status(409).send({ erro: 'Pendência já assumida ou concluída' })
    }

    const funcionario = await prisma.funcionario.findUnique({ where: { id: funcionarioId } })
    if (!funcionario || !funcionario.ativo || funcionario.hotelId !== pendencia.hotelId) {
      return reply.status(400).send({ erro: 'Funcionário inválido' })
    }

    // transação: tudo ou nada
    const atualizada = await prisma.$transaction(async (tx) => {
      const { count } = await tx.pendencia.updateMany({
        where: { id, responsavelId: null, status: { not: 'concluida' } },
        data: { responsavelId: funcionarioId, status: 'em_andamento' },
      })
      if (count === 0) {
        throw new AppError(409, 'Pendência já assumida ou concluída')
      }
      await tx.pendenciaHistorico.create({
        data: {
          pendenciaId: id,
          funcionarioId,
          acao: 'assumiu',
          statusAnterior: pendencia.status,
          statusNovo: 'em_andamento',
        },
      })
      return tx.pendencia.findUnique({ where: { id } })
    })

    return atualizada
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