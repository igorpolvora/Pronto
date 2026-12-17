import Fastify from 'fastify'

const app = Fastify({ logger: true })

app.get('/health', async () => {
  return { status: 'ok' }
})

const port = Number(process.env.PORT ?? 3333)
await app.listen({ port, host: '0.0.0.0' })