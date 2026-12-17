-- CreateEnum
CREATE TYPE "TipoEspaco" AS ENUM ('quarto', 'sala', 'auditorio', 'area_comum');

-- CreateEnum
CREATE TYPE "CategoriaPendencia" AS ENUM ('manutencao', 'limpeza', 'achados_perdidos', 'hospede', 'outro');

-- CreateEnum
CREATE TYPE "Prioridade" AS ENUM ('baixa', 'normal', 'urgente');

-- CreateEnum
CREATE TYPE "StatusPendencia" AS ENUM ('aberta', 'em_andamento', 'concluida');

-- CreateEnum
CREATE TYPE "AcaoHistorico" AS ENUM ('criou', 'assumiu', 'mudou_status', 'comentou');

-- CreateTable
CREATE TABLE "hotel" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "cnpj" CHAR(14),
    "endereco" TEXT,
    "telefone" VARCHAR(20),
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hotel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "setor" (
    "id" SERIAL NOT NULL,
    "hotel_id" INTEGER NOT NULL,
    "nome" VARCHAR(60) NOT NULL,

    CONSTRAINT "setor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funcionario" (
    "id" SERIAL NOT NULL,
    "hotel_id" INTEGER NOT NULL,
    "setor_id" INTEGER NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "funcionario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "espaco" (
    "id" SERIAL NOT NULL,
    "hotel_id" INTEGER NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "tipo" "TipoEspaco" NOT NULL,
    "andar" INTEGER,

    CONSTRAINT "espaco_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pendencia" (
    "id" SERIAL NOT NULL,
    "hotel_id" INTEGER NOT NULL,
    "titulo" VARCHAR(150) NOT NULL,
    "descricao" TEXT,
    "categoria" "CategoriaPendencia" NOT NULL,
    "prioridade" "Prioridade" NOT NULL DEFAULT 'normal',
    "status" "StatusPendencia" NOT NULL DEFAULT 'aberta',
    "setor_destino_id" INTEGER NOT NULL,
    "espaco_id" INTEGER,
    "criado_por_id" INTEGER NOT NULL,
    "responsavel_id" INTEGER,
    "prazo" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,
    "concluido_em" TIMESTAMPTZ,

    CONSTRAINT "pendencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pendencia_historico" (
    "id" SERIAL NOT NULL,
    "pendencia_id" INTEGER NOT NULL,
    "funcionario_id" INTEGER NOT NULL,
    "acao" "AcaoHistorico" NOT NULL,
    "status_anterior" "StatusPendencia",
    "status_novo" "StatusPendencia",
    "comentario" TEXT,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pendencia_historico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hotel_cnpj_key" ON "hotel"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "setor_hotel_id_nome_key" ON "setor"("hotel_id", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "funcionario_email_key" ON "funcionario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "espaco_hotel_id_nome_key" ON "espaco"("hotel_id", "nome");

-- AddForeignKey
ALTER TABLE "setor" ADD CONSTRAINT "setor_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funcionario" ADD CONSTRAINT "funcionario_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funcionario" ADD CONSTRAINT "funcionario_setor_id_fkey" FOREIGN KEY ("setor_id") REFERENCES "setor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "espaco" ADD CONSTRAINT "espaco_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia" ADD CONSTRAINT "pendencia_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia" ADD CONSTRAINT "pendencia_setor_destino_id_fkey" FOREIGN KEY ("setor_destino_id") REFERENCES "setor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia" ADD CONSTRAINT "pendencia_espaco_id_fkey" FOREIGN KEY ("espaco_id") REFERENCES "espaco"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia" ADD CONSTRAINT "pendencia_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "funcionario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia" ADD CONSTRAINT "pendencia_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "funcionario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia_historico" ADD CONSTRAINT "pendencia_historico_pendencia_id_fkey" FOREIGN KEY ("pendencia_id") REFERENCES "pendencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendencia_historico" ADD CONSTRAINT "pendencia_historico_funcionario_id_fkey" FOREIGN KEY ("funcionario_id") REFERENCES "funcionario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
