import '@fastify/jwt'

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { id: number; hotelId: number }
    user: { id: number; hotelId: number }
  }
}