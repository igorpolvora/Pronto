CREATE TABLE hotel (
  id         SERIAL PRIMARY KEY,
  nome       VARCHAR(120) NOT NULL,
  cnpj       CHAR(14) UNIQUE,
  endereco   TEXT,
  telefone   VARCHAR(20),
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE setor (
  id        SERIAL PRIMARY KEY,
  hotel_id  INT NOT NULL REFERENCES hotel(id),
  nome      VARCHAR(60) NOT NULL,
  UNIQUE (hotel_id, nome)
);

CREATE TABLE funcionario (
  id          SERIAL PRIMARY KEY,
  hotel_id    INT NOT NULL REFERENCES hotel(id),
  setor_id    INT NOT NULL REFERENCES setor(id),
  nome        VARCHAR(120) NOT NULL,
  email       VARCHAR(160) NOT NULL UNIQUE,
  senha_hash  TEXT NOT NULL,
  ativo       BOOLEAN NOT NULL DEFAULT true
);


CREATE TABLE espaco (
  id        SERIAL PRIMARY KEY,
  hotel_id  INT NOT NULL REFERENCES hotel(id),
  nome      VARCHAR(80) NOT NULL,
  tipo      VARCHAR(30) NOT NULL CHECK (tipo IN ('quarto','sala','auditorio','area_comum')),
  andar     INT,
  UNIQUE (hotel_id, nome)
);

CREATE TABLE pendencia (
  id                SERIAL PRIMARY KEY,
  hotel_id          INT NOT NULL REFERENCES hotel(id),
  titulo            VARCHAR(150) NOT NULL,
  descricao         TEXT,
  categoria         VARCHAR(30) NOT NULL CHECK (categoria IN ('manutencao','limpeza','achados_perdidos','hospede','outro')),
  prioridade        VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('baixa','normal','urgente')),
  status            VARCHAR(20) NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','em_andamento','concluida')),
  setor_destino_id  INT NOT NULL REFERENCES setor(id),
  espaco_id         INT REFERENCES espaco(id),
  criado_por_id     INT NOT NULL REFERENCES funcionario(id),
  responsavel_id    INT REFERENCES funcionario(id),
  prazo             TIMESTAMPTZ,
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  concluido_em      TIMESTAMPTZ
);

CREATE TABLE pendencia_historico (
  id               SERIAL PRIMARY KEY,
  pendencia_id     INT NOT NULL REFERENCES pendencia(id),
  funcionario_id   INT NOT NULL REFERENCES funcionario(id),
  acao             VARCHAR(20) NOT NULL CHECK (acao IN ('criou','assumiu','mudou_status','comentou')),
  status_anterior  VARCHAR(20),
  status_novo      VARCHAR(20),
  comentario       TEXT,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now()
);
