import Fastify from 'fastify'
import { pendenciasRoutes } from './modules/pendencias/pendencias.routes.js'

const app = Fastify({ logger: true })

app.get('/health', async () => {
  return { status: 'ok' }
})

app.register(pendenciasRoutes)

const port = Number(process.env.PORT ?? 3333)
await app.listen({ port, host: '0.0.0.0' })