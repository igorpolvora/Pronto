# ADR-001: Stack tecnológica do MVP

- Status: Aceito
- Data: 2026-12-16

## Contexto
Estamos construindo um sistema para auxiliar a rotina de um hotel: registrar
pendências entre recepção, governança e manutenção, com responsável, status e
histórico. O sistema precisa funcionar no computador da recepção e no celular
da equipe.
Restrições: um único desenvolvedor com ~6h por semana, orçamento de até
R$200/mês e conhecimento prévio em JavaScript/TypeScript e React.

## Decisão
- Frontend: React + Vite (TypeScript)
- Backend: API REST em Node.js com Fastify (TypeScript)
- Banco: PostgreSQL, acessado via Prisma (ORM e migrations)
- Hospedagem: Vercel (front) + Render (API) + Neon (banco), planos gratuitos

## Alternativas consideradas
- **Next.js (front e back juntos):** mais rápido para lançar e um só deploy.
  Rejeitado porque mistura front e back e reduz o aprendizado de API REST e
  arquitetura, que é um objetivo do projeto.
- **Java Spring Boot + React:** forte no mercado brasileiro e já há
  experiência com CRUD em Java. Rejeitado porque exige duas linguagens ao
  mesmo tempo, o que é inviável com 6h por semana.

## Consequências
**Positivas**
- Uma linguagem só (TypeScript) no projeto inteiro, o que reduz a curva de aprendizado.
- Reaproveita o conhecimento de React que já existe.
- A API separada deixa claras as responsabilidades e permite outros clientes no futuro (ex.: app mobile).
- Custo inicial R$0.

**Negativas e como lidamos**
- Dois projetos e dois deploys → organizar em um único repositório (monorepo).
- Node não tem estrutura padrão → definir a estrutura de pastas e as convenções desde o início.
- Sem prática de Java/Spring → aceito; pode ser estudado à parte.
- A API no plano grátis "dorme" (~30–50s para acordar) → aceitável no piloto; reavaliar se atrapalhar a equipe.