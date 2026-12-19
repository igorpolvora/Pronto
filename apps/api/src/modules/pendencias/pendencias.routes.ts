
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
})

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
})

const mudarStatusSchema = z.object({
  status: z.enum(['aberta', 'em_andamento', 'concluida']),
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

  // LISTAR (só do hotel de quem está logado)
  app.get('/pendencias', async (request) => {
    return prisma.pendencia.findMany({
      where: {
        status: { not: 'concluida' },
        hotelId: request.user.hotelId,
      },
      orderBy: { criadoEm: 'desc' },
      include: {
        setorDestino: { select: { nome: true } },
        espaco: { select: { nome: true } },
        criadoPor: { select: { nome: true } },
        responsavel: { select: { nome: true } },
      },
    })
  })

  // HISTÓRICO de uma pendência (só se for do meu hotel)
  app.get('/pendencias/:id/historico', async (request) => {
    const params = idParamSchema.safeParse(request.params)
    if (!params.success) {
      throw new AppError(400, 'ID inválido')
    }

    const pendencia = await prisma.pendencia.findUnique({
      where: { id: params.data.id },
    })

    if (!pendencia || pendencia.hotelId !== request.user.hotelId) {
      throw new AppError(404, 'Pendência não encontrada')
    }

    return prisma.pendenciaHistorico.findMany({
      where: { pendenciaId: params.data.id },
      orderBy: { criadoEm: 'asc' },
      include: {
        funcionario: {
          select: { nome: true },
        },
      },
    })
  })

  // CRIAR (autor = quem está logado)
  app.post('/pendencias', async (request, reply) => {
    const resultado = criarPendenciaSchema.safeParse(request.body)
    if (!resultado.success) {
      return reply.status(400).send({
        erro: 'Dados inválidos',
        detalhes: resultado.error.issues,
      })
    }
    const dados = resultado.data

    const autor = await prisma.funcionario.findUnique({
      where: { id: request.user.id },
    })
    if (!autor || !autor.ativo) {
      throw new AppError(401, 'Funcionário inválido ou inativo')
    }

    // ids que vieram do cliente: só valem se forem do hotel de quem está logado.
    // 400 (e não 404): a rota existe, o que está errado é um dado do corpo.
    const setor = await prisma.setor.findFirst({
      where: { id: dados.setorDestinoId, hotelId: request.user.hotelId },
    })
    if (!setor) {
      throw new AppError(400, 'Setor inválido')
    }

    if (dados.espacoId !== undefined) {
      const espaco = await prisma.espaco.findFirst({
        where: { id: dados.espacoId, hotelId: request.user.hotelId },
      })
      if (!espaco) {
        throw new AppError(400, 'Espaço inválido')
      }
    }

    const pendencia = await prisma.pendencia.create({
      data: {
        ...dados,
        // não veio no corpo -> grava null (o Prisma não aceita undefined nos tipos)
        descricao: dados.descricao ?? null,
        espacoId: dados.espacoId ?? null,
        criadoPorId: autor.id,
        hotelId: autor.hotelId,
        historico: {
          create: {
            acao: 'criou',
            statusNovo: 'aberta',
            funcionarioId: autor.id,
          },
        },
      },
    })

    return reply.status(201).send(pendencia)
  })

  // ASSUMIR
  app.patch('/pendencias/:id/assumir', async (request, reply) => {
    const params = idParamSchema.safeParse(request.params)
    if (!params.success) {
      return reply.status(400).send({ erro: 'Dados inválidos' })
    }
    const { id } = params.data
    const funcionarioId = request.user.id

    const pendencia = await prisma.pendencia.findUnique({
      where: { id },
    })
    if (!pendencia || pendencia.hotelId !== request.user.hotelId) {
      throw new AppError(404, 'Pendência não encontrada')
    }

    return prisma.$transaction(async (tx) => {
      const { count } = await tx.pendencia.updateMany({
        where: {
          id,
          responsavelId: null,
          status: { not: 'concluida' },
        },
        data: {
          responsavelId: funcionarioId,
          status: 'em_andamento',
        },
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
    const { status } = body.data
    const funcionarioId = request.user.id

    const pendencia = await prisma.pendencia.findUnique({
      where: { id },
    })

    if (!pendencia || pendencia.hotelId !== request.user.hotelId) {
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
        throw new AppError(
          409,
          'A pendência foi alterada por outra pessoa. Atualize a tela.',
        )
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
