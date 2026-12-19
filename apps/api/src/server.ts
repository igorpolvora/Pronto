import 'dotenv/config'
import cors from '@fastify/cors'
import Fastify from 'fastify'
import { pendenciasRoutes } from './modules/pendencias/pendencias.routes.js'
import { AppError } from './lib/errors.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { setoresRoutes } from './modules/setores/setores.routes.js'
import { espacosRoutes } from './modules/espacos/espacos.routes.js'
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

// 1. plugins (infraestrutura): valem para tudo o que vem depois
app.register(cors, {
  origin: process.env.WEB_ORIGIN ?? false, // sem a variável, nenhum site é liberado
  methods: ['GET', 'POST', 'PATCH'],
})
app.register(fastifyJwt, { secret: process.env.JWT_SECRET! })

// 2. rotas (regras de negócio)
app.register(authRoutes)
app.register(pendenciasRoutes)
app.register(setoresRoutes)
app.register(espacosRoutes)

const port = Number(process.env.PORT ?? 3333)
await app.listen({ port, host: '0.0.0.0' })