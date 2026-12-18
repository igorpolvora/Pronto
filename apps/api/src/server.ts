import Fastify from 'fastify'
import { pendenciasRoutes } from './modules/pendencias/pendencias.routes.js'
import { AppError } from './lib/errors.js'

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

const port = Number(process.env.PORT ?? 3333)
await app.listen({ port, host: '0.0.0.0' })