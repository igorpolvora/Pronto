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
  criadoPorId: z.number().int().positive(),
})

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

const assumirSchema = z.object({
  funcionarioId: z.number().int().positive(), 
})

const mudarStatusSchema = z.object({
  status: z.enum(['aberta', 'em_andamento', 'concluida']),
  funcionarioId: z.number().int().positive(), 
})

export async function pendenciasRoutes(app: FastifyInstance) {

  // porteiro: toda rota deste módulo exige token válido
  app.addHook('onRequest', async (request) => {
    try {
      await request.jwtVerify()
    } catch {
      throw new AppError(401, 'Não autenticado')
    }
  })

  // LISTAR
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

  // CRIAR
  app.post('/pendencias', async (request, reply) => {
    const resultado = criarPendenciaSchema.safeParse(request.body)
    if (!resultado.success) {
      return reply.status(400).send({ erro: 'Dados inválidos', detalhes: resultado.error.issues })
    }
    const dados = resultado.data

    const autor = await prisma.funcionario.findUnique({ where: { id: dados.criadoPorId } })
    if (!autor || !autor.ativo) {
      throw new AppError(400, 'Funcionário inválido ou inativo')
    }

    const pendencia = await prisma.pendencia.create({
      data: {
        ...dados,
        hotelId: autor.hotelId,
        historico: { create: { acao: 'criou', statusNovo: 'aberta', funcionarioId: autor.id } },
      },
    })

    return reply.status(201).send(pendencia)
  })

  // ASSUMIR
  app.patch('/pendencias/:id/assumir', async (request, reply) => {
    const params = idParamSchema.safeParse(request.params)
    const body = assumirSchema.safeParse(request.body)
    if (!params.success || !body.success) {
      return reply.status(400).send({ erro: 'Dados inválidos' })
    }
    const { id } = params.data
    const { funcionarioId } = body.data

    const pendencia = await prisma.pendencia.findUnique({ where: { id } })
    if (!pendencia) {
      throw new AppError(404, 'Pendência não encontrada')
    }

    return prisma.$transaction(async (tx) => {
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
  })

  // MUDAR STATUS
  app.patch('/pendencias/:id/status', async (request, reply) => {
    const params = idParamSchema.safeParse(request.params)
    const body = mudarStatusSchema.safeParse(request.body)
    if (!params.success || !body.success) {
      return reply.status(400).send({ erro: 'Dados inválidos' })
    }
    const { id } = params.data
    const { status, funcionarioId } = body.data

    const pendencia = await prisma.pendencia.findUnique({ where: { id } })
    if (!pendencia) {
      throw new AppError(404, 'Pendência não encontrada')
    }
    if (pendencia.status === 'concluida') {
      throw new AppError(409, 'Pendência já concluída')
    }
    if (pendencia.status === status) {
      throw new AppError(400, 'A pendência já está nesse status')
    }

    return prisma.$transaction(async (tx) => {
      const { count } = await tx.pendencia.updateMany({
        where: { id, status: pendencia.status },
        data: {
          status,
          concluidoEm: status === 'concluida' ? new Date() : null,
        },
      })
      if (count === 0) {
        throw new AppError(409, 'A pendência foi alterada por outra pessoa. Atualize a tela.')
      }
      await tx.pendenciaHistorico.create({
        data: {
          pendenciaId: id,
          funcionarioId,
          acao: 'mudou_status',
          statusAnterior: pendencia.status,
          statusNovo: status,
        },
      })
      return tx.pendencia.findUnique({ where: { id } })
    })
  })
}