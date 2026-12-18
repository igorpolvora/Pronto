import 'dotenv/config'
import Fastify from 'fastify'
import { pendenciasRoutes } from './modules/pendencias/pendencias.routes.js'
import { AppError } from './lib/errors.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import fastifyJwt from '@fastify/jwt'

const app = Fastify({ logger: true })

app.get('/health', async () => {
  return { status: 'ok' }
})

app.setErrorHandler((error, request, reply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({ erro: error.message })
  }

  request.log.error(error)
  return reply.status(500).send({ erro: 'Erro interno. Tente novamente.' })
})

app.register(pendenciasRoutes)
app.register(authRoutes)
app.register(fastifyJwt, { secret: process.env.JWT_SECRET! })

const port = Number(process.env.PORT ?? 3333)
await app.listen({ port, host: '0.0.0.0' })