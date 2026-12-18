import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '../../lib/prisma.js'
import { AppError } from '../../lib/errors.js'

const loginSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(1),
})

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/login', async (request, reply) => {
    const body = loginSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ erro: 'Dados inválidos' })
    }
    const { email, senha } = body.data

    const funcionario = await prisma.funcionario.findUnique({ where: { email } })
    const senhaOk = funcionario ? await bcrypt.compare(senha, funcionario.senhaHash) : false

    if (!funcionario || !senhaOk || !funcionario.ativo) {
      throw new AppError(401, 'Email ou senha inválidos')
    }

    const token = app.jwt.sign(
      { id: funcionario.id, hotelId: funcionario.hotelId },
      { expiresIn: '12h' },
    )
    return { token, nome: funcionario.nome }
  })
}