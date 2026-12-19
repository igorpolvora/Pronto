# CLAUDE.md — Pronto

Este arquivo orienta o Claude Code neste repositório. Leia inteiro antes de qualquer tarefa.

## O produto

**Pronto** é um SaaS de pendências entre setores (recepção, governança, manutenção) para hotéis e pousadas pequenos. Uma pendência tem setor de destino, responsável, status e histórico (quem fez o quê e quando). O piloto será no hotel onde o Igor trabalha, usado por recepcionistas em turnos de 8h (inclusive de madrugada), no PC da recepção e no celular da governança e da manutenção.

Fora do escopo agora: integração com PMS, multi-hotel na interface (o banco já tem `hotelId`), IA (planejada para a v0.2), dados pessoais de hóspedes (usar só o número do quarto, por LGPD).

## Com quem você está trabalhando

O Igor é estudante de Engenharia de Software e está aprendendo full stack com este projeto. Ele atua como **tech lead e tester**: você implementa, ele revisa, testa e decide. O objetivo não é só entregar código, é ele **entender** o que foi feito e conseguir explicar numa entrevista.

Por isso, sempre:

1. **Responda em português.**
2. **Antes de mexer em código**, diga em poucas linhas o plano: quais arquivos vai criar ou alterar e por quê.
3. **Depois de mexer**, explique cada mudança de forma didática: o que o trecho faz, por que foi feito assim e qual alternativa existia. Use exemplos do dia a dia de hotel quando ajudar (ele aprende bem com analogias da recepção e da auditoria).
4. **Termine com um roteiro de teste** que ele mesmo execute (comandos PowerShell e passos no navegador), com o resultado esperado de cada passo.
5. **Termine com 1 ou 2 perguntas de checagem** sobre o porquê da solução (não sobre a sintaxe). Ex.: "O que aconteceria se o hotelId viesse do corpo da requisição?"
6. Se ele perguntar algo, responda o conceito antes do código.

## Regras de comportamento (importantes)

- **Não invente** funções, opções de bibliotecas, flags ou APIs. Se não tiver certeza de que algo existe na versão instalada, confira em `node_modules`, no `package.json` ou na documentação oficial, ou diga que não tem certeza.
- **Não tome decisões grandes de arquitetura sozinho.** Exemplos: trocar biblioteca ou framework, adicionar um serviço novo (Redis, fila, WebSocket), mudar a estrutura de pastas inteira, mudar o modelo de autenticação, mudar o schema de forma que apague dados. Nesses casos, **pare, explique as opções com prós e contras e sugira registrar um ADR** em `docs/adr/` (próximo número livre). Espere a decisão do Igor.
- **Escopo pequeno:** faça só o que a tarefa pede. Se encontrar outro problema, anote no fim da resposta como sugestão, não corrija junto.
- **Não instale dependências sem avisar** o nome, para que serve e por que não dá para resolver sem ela.
- **Nunca** leia, crie com valores reais ou commite arquivos `.env`. Se precisar de uma variável nova, adicione no `.env.example` correspondente (com valor vazio ou fictício) e diga ao Igor o que colocar no `.env` dele.
- **Git:** trabalhe numa branch nova a partir da `main` atualizada. Você pode criar a branch e fazer commits **depois que o Igor testar e aprovar**. **Não faça push, não abra PR, não faça merge e nunca use `--force`**: o push e o PR são do Igor (faz parte do aprendizado dele). Nunca commite direto na `main`.
- Não altere migrations que já existem em `apps/api/prisma/migrations/`. Mudança de schema = migration nova.

## Ambiente

- Windows. No PC do trabalho o PowerShell bloqueia scripts: nos comandos para o Igor digitar, use **`npm.cmd` e `npx.cmd`** em vez de `npm` e `npx`.
- No PowerShell, para ler arquivos com acento use `Get-Content -Encoding UTF8`.
- Banco: Postgres 17 via `docker-compose.yml` na raiz, container `pronto-db`, porta do host **5434**. Se a API der `ECONNREFUSED` ou erro 500 ao acessar o banco, a primeira suspeita é o Docker Desktop desligado.
- **Existem dois `.env`**:
  - `/.env` (raiz): usado pelo Docker Compose (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`).
  - `/apps/api/.env`: usado pela API e pelo Prisma (`DATABASE_URL`, `JWT_SECRET`, `WEB_ORIGIN`, `PORT`).

### Comandos

```powershell
# banco (na raiz)
docker compose up -d

# API (em apps/api) — roda em http://localhost:3333
npm.cmd run dev
npx.cmd prisma migrate dev --name nome_da_mudanca   # nova migration
npx.cmd prisma generate                              # regenera o client (src/generated, fora do git)
npx.cmd prisma db seed                               # recria os dados de teste

# Web (em apps/web) — roda em http://localhost:5173
npm.cmd run dev
npm.cmd run lint
npm.cmd run build
```

Usuários do seed: `noite@treino.com` (Recepção) e `gov@treino.com` (Governança), senha `senha123`.

## Estrutura

```
docker-compose.yml        Postgres de desenvolvimento
docs/adr/                 decisões de arquitetura (ADR-001 stack, ADR-002 token)
docs/db/schema.sql        modelo original em SQL (referência)
apps/api/                 API REST: Fastify 5 + TypeScript (ESM) + Prisma 7 + zod
  prisma/schema.prisma    fonte da verdade do banco
  prisma/seed.ts          dados de teste
  src/server.ts           cria o app, registra plugins e depois rotas
  src/lib/prisma.ts       PrismaClient único (adapter-pg)
  src/lib/errors.ts       AppError(statusCode, message)
  src/types/              tipagem do payload do JWT
  src/modules/<modulo>/<modulo>.routes.ts   rotas por módulo (auth, pendencias, setores)
apps/web/                 React 19 + Vite + TypeScript
  src/App.tsx             telas (Login, Quadro, NovaPendencia)
```

## Convenções da API (seguir sempre)

- **ESM:** imports internos terminam em **`.js`**, mesmo o arquivo sendo `.ts` (ex.: `import { prisma } from '../../lib/prisma.js'`). Tipos com **`import type`** (o tsconfig usa `verbatimModuleSyntax`).
- **Um módulo por pasta** em `src/modules/`, exportando `async function xxxRoutes(app: FastifyInstance)`, registrado no `server.ts`.
- **Ordem no `server.ts`:** plugins (`@fastify/cors`, `@fastify/jwt`) **antes** das rotas. Se inverter, respostas de erro saem sem cabeçalho CORS e o navegador mostra erro de rede.
- **CORS:** `origin` vem de `WEB_ORIGIN` e `methods` são explícitos (`GET`, `POST`, `PATCH`). Método novo (ex.: `DELETE`) precisa ser adicionado lá.
- **Porteiro por módulo:** módulos protegidos têm `app.addHook('onRequest', ...)` com `await request.jwtVerify()` e, em caso de falha, `throw new AppError(401, 'Não autenticado')`. Siga o padrão de `pendencias.routes.ts` e `setores.routes.ts` (não existe `app.authenticate` neste projeto).
- **Quem fez e de qual hotel vêm SEMPRE do token:** `request.user.id` e `request.user.hotelId`. Nunca aceite `funcionarioId`, `criadoPorId` ou `hotelId` no corpo, na URL ou na query.
- **Multi-tenancy:** toda consulta filtra por `hotelId: request.user.hotelId`. Todo id recebido do cliente (pendência, setor, espaço) precisa ser conferido como pertencente ao hotel do usuário.
- **IDOR:** recurso de outro hotel responde **404** (não 403), para não revelar que ele existe.
- **Validação com zod** usando `safeParse`. Corpo ou parâmetro inválido → `400` com `{ erro: 'Dados inválidos' }` (pode incluir `detalhes`).
- **Erros de regra de negócio:** `throw new AppError(status, 'mensagem em português para o usuário')`. O `setErrorHandler` do `server.ts` transforma em `{ erro: mensagem }`. Erros inesperados viram 500 com mensagem genérica e são logados.
- **Mudança de status sempre grava histórico na mesma transação** (`prisma.$transaction`), com `statusAnterior` e `statusNovo`. Use `updateMany` com condição no `where` (ex.: `status: pendencia.status`) para evitar condição de corrida, e responda **409** quando `count === 0`.
- **Ordem das checagens numa rota:** validar entrada (400) → buscar e conferir hotel (404) → regras de negócio (409/400) → transação.
- Respostas e mensagens de erro em português. Nomes de domínio em português (pendencia, setor, funcionario, espaco); termos técnicos podem ficar em inglês.
- **Prisma fixado em 7.10.1.** Não atualize para a 8 (a tag `latest` do npm pode apontar para um release candidate). O client é gerado em `src/generated/prisma` (está no `.gitignore`).

## Convenções do front

- Token JWT guardado em **`sessionStorage`** (ver ADR-002). Resposta 401 da API → apagar o token e voltar para o login.
- Requisições autenticadas com cabeçalho `Authorization: Bearer <token>`.
- Mostrar a mensagem do campo `erro` que a API devolve.
- Público: recepcionista às 3h da manhã e governança no celular. Priorize **letra grande, alto contraste, poucos cliques, botões grandes**, funcionar bem em tela de celular. Sem biblioteca de componentes por enquanto (CSS simples); se achar que precisa de uma, pergunte antes.

## Git e PR

- **Conventional Commits** em inglês, com escopo: `feat(api): ...`, `feat(web): ...`, `fix(api): ...`, `docs(adr): ...`, `test(api): ...`, `chore: ...`.
- **Uma tarefa = uma branch = um PR pequeno**, saindo da `main` atualizada (`git switch main`, `git pull`, `git switch -c feat/nome`).
- Commits pequenos e com uma intenção cada. Antes de commitar, mostre ao Igor o resumo do `git diff` para ele ler.

## Dívidas técnicas conhecidas

- Login: timing attack (e-mail inexistente responde mais rápido porque não roda o `bcrypt.compare`) e falta de limite de tentativas.
- `POST /pendencias`: `setorDestinoId` e `espacoId` não são conferidos contra o hotel do usuário.
- Token em `sessionStorage` (cookie httpOnly fica para depois; ver ADR-002).
- `prisma/seed.ts` tem duas linhas soltas no topo (`hash`/`ok`) sem uso.
- Sem testes automatizados e sem CI ainda.
