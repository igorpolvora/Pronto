generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum TipoEspaco {
  quarto
  sala
  auditorio
  area_comum
}

enum CategoriaPendencia {
  manutencao
  limpeza
  achados_perdidos
  hospede
  outro
}

enum Prioridade {
  baixa
  normal
  urgente
}

enum StatusPendencia {
  aberta
  em_andamento
  concluida
}

enum AcaoHistorico {
  criou
  assumiu
  mudou_status
  comentou
}

model Hotel {
  id        Int      @id @default(autoincrement())
  nome      String   @db.VarChar(120)
  cnpj      String?  @unique @db.Char(14)
  endereco  String?
  telefone  String?  @db.VarChar(20)
  criadoEm  DateTime @default(now()) @map("criado_em") @db.Timestamptz

  setores      Setor[]
  funcionarios Funcionario[]
  espacos      Espaco[]
  pendencias   Pendencia[]

  @@map("hotel")
}

model Setor {
  id       Int    @id @default(autoincrement())
  hotelId  Int    @map("hotel_id")
  nome     String @db.VarChar(60)

  hotel        Hotel         @relation(fields: [hotelId], references: [id])
  funcionarios Funcionario[]
  pendencias   Pendencia[]

  @@unique([hotelId, nome])
  @@map("setor")
}

model Funcionario {
  id         Int     @id @default(autoincrement())
  hotelId    Int     @map("hotel_id")
  setorId    Int     @map("setor_id")
  nome       String  @db.VarChar(120)
  email      String  @unique @db.VarChar(160)
  senhaHash  String  @map("senha_hash")
  ativo      Boolean @default(true)

  hotel Hotel @relation(fields: [hotelId], references: [id])
  setor Setor @relation(fields: [setorId], references: [id])

  pendenciasCriadas     Pendencia[]          @relation("PendenciaCriadaPor")
  pendenciasResponsavel Pendencia[]          @relation("PendenciaResponsavel")
  historico             PendenciaHistorico[]

  @@map("funcionario")
}

model Espaco {
  id       Int        @id @default(autoincrement())
  hotelId  Int        @map("hotel_id")
  nome     String     @db.VarChar(80)
  tipo     TipoEspaco
  andar    Int?

  hotel      Hotel       @relation(fields: [hotelId], references: [id])
  pendencias Pendencia[]

  @@unique([hotelId, nome])
  @@map("espaco")
}

model Pendencia {
  id              Int                @id @default(autoincrement())
  hotelId         Int                @map("hotel_id")
  titulo          String             @db.VarChar(150)
  descricao       String?
  categoria       CategoriaPendencia
  prioridade      Prioridade         @default(normal)
  status          StatusPendencia    @default(aberta)
  setorDestinoId  Int                @map("setor_destino_id")
  espacoId        Int?               @map("espaco_id")
  criadoPorId     Int                @map("criado_por_id")
  responsavelId   Int?               @map("responsavel_id")
  prazo           DateTime?          @db.Timestamptz
  criadoEm        DateTime           @default(now()) @map("criado_em") @db.Timestamptz
  atualizadoEm    DateTime           @updatedAt @map("atualizado_em") @db.Timestamptz // 🆕 3)
  concluidoEm     DateTime?          @map("concluido_em") @db.Timestamptz

  hotel        Hotel        @relation(fields: [hotelId], references: [id])
  setorDestino Setor        @relation(fields: [setorDestinoId], references: [id])
  espaco       Espaco?      @relation(fields: [espacoId], references: [id])
  criadoPor    Funcionario  @relation("PendenciaCriadaPor", fields: [criadoPorId], references: [id])
  responsavel  Funcionario? @relation("PendenciaResponsavel", fields: [responsavelId], references: [id])
  historico    PendenciaHistorico[]

  @@map("pendencia")
}

model PendenciaHistorico {
  id              Int              @id @default(autoincrement())
  pendenciaId     Int              @map("pendencia_id")
  funcionarioId   Int              @map("funcionario_id")
  acao            AcaoHistorico
  statusAnterior  StatusPendencia? @map("status_anterior")
  statusNovo      StatusPendencia? @map("status_novo")
  comentario      String?
  criadoEm        DateTime         @default(now()) @map("criado_em") @db.Timestamptz

  pendencia   Pendencia   @relation(fields: [pendenciaId], references: [id])
  funcionario Funcionario @relation(fields: [funcionarioId], references: [id])

  @@map("pendencia_historico")
}