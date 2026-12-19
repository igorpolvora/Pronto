import { prisma } from '../src/lib/prisma.js'
import bcrypt from 'bcryptjs'

const hash = await bcrypt.hash('senha123', 10)       // senha → hash (no cadastro)
const ok = await bcrypt.compare('senha123', hash)    // confere (no login) → true/false

async function main() {

  const senhaTeste = 'senha123'
  const senhaHash = await bcrypt.hash(senhaTeste, 10)

  // limpa na ordem INVERSA da criação
  await prisma.pendenciaHistorico.deleteMany()
  await prisma.pendencia.deleteMany()
  await prisma.espaco.deleteMany()
  await prisma.funcionario.deleteMany()
  await prisma.setor.deleteMany()
  await prisma.hotel.deleteMany()

  const hotel = await prisma.hotel.create({ data: { nome: 'Hotel Treino' } })

  const criarSetor = (nome: string) =>
    prisma.setor.create({ data: { nome, hotelId: hotel.id } })
  const [recepcao, governanca, manutencao] = await Promise.all([
    criarSetor('Recepção'),
    criarSetor('Governança'),
    criarSetor('Manutenção'),
  ])

  const noite = await prisma.funcionario.create({
    data: { nome: 'Recepcionista Noite', email: 'noite@treino.com', senhaHash, hotelId: hotel.id, setorId: recepcao.id },
  })
  await prisma.funcionario.create({
    data: { nome: 'Governanta', email: 'gov@treino.com', senhaHash, hotelId: hotel.id, setorId: governanca.id },
  })

  const apto409 = await prisma.espaco.create({
    data: { nome: '409', tipo: 'quarto', andar: 4, hotelId: hotel.id },
  })
  await prisma.espaco.createMany({
    data: [
      { nome: '101', tipo: 'quarto', andar: 1, hotelId: hotel.id },
      { nome: '102', tipo: 'quarto', andar: 1, hotelId: hotel.id },
      { nome: '205', tipo: 'quarto', andar: 2, hotelId: hotel.id },
      { nome: '310', tipo: 'quarto', andar: 3, hotelId: hotel.id },
      { nome: '512', tipo: 'quarto', andar: 5, hotelId: hotel.id },
      { nome: 'Auditório Inah Fontes', tipo: 'auditorio', hotelId: hotel.id },
      { nome: 'Auditório Eduardo Fontes', tipo: 'auditorio', hotelId: hotel.id },
      { nome: 'Sala Business', tipo: 'sala', hotelId: hotel.id },
    ],
  })

  await prisma.pendencia.create({
    data: {
      titulo: 'Ar-condicionado pingando',
      categoria: 'manutencao',
      prioridade: 'urgente',
      hotelId: hotel.id,
      setorDestinoId: manutencao.id,
      espacoId: apto409.id,
      criadoPorId: noite.id,
      historico: { create: { acao: 'criou', statusNovo: 'aberta', funcionarioId: noite.id } },
    },
  })

  await prisma.pendencia.create({
    data: {
      titulo: 'Carregador esquecido no 409',
      categoria: 'achados_perdidos',
      hotelId: hotel.id,
      setorDestinoId: governanca.id,
      espacoId: apto409.id,
      criadoPorId: noite.id,
      historico: { create: { acao: 'criou', statusNovo: 'aberta', funcionarioId: noite.id } },
    },
  })

  console.log('Seed concluído ✅')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())