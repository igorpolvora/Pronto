# ADR-002: Armazenamento do token de autenticação no front-end

- **Status:** Aceita
- **Data:** 2026-12-18
- **Autor:** Igor Polvora

## Contexto

O Pronto usa autenticação com JWT: após o login (`POST /auth/login`), a API devolve um token assinado, válido por 12 horas, que o front-end precisa enviar no cabeçalho `Authorization: Bearer <token>` em todas as rotas protegidas.

O front-end precisa guardar esse token em algum lugar. O contexto de uso pesa nessa decisão:

- O público-alvo são **hotéis e pousadas pequenos**.
- A recepção costuma ter **um computador compartilhado** entre turnos (manhã 6h-14h, tarde 14h-22h, noite 22h-6h).
- Na troca de turno, é comum o funcionário sair **sem clicar em "sair"**.
- Toda ação gera uma linha no **histórico de auditoria**, assinada pelo funcionário do token. Se a sessão de um funcionário continuar ativa para o próximo, as ações ficam registradas no nome errado e a auditoria perde o valor.
- Recarregar a página sem querer (F5) durante o turno não pode obrigar a um novo login a todo momento.

## Opções consideradas

| Opção | Sobrevive ao F5 | Some ao fechar o navegador | Legível por JavaScript (risco de XSS) | Exige mudança na API |
|---|---|---|---|---|
| `localStorage` | Sim | **Não** | Sim | Não |
| Memória (estado do React) | **Não** | Sim | Sim (enquanto a página está aberta) | Não |
| `sessionStorage` | Sim | Sim | Sim | Não |
| Cookie `httpOnly` | Sim | Configurável | **Não** | **Sim** (cookies, CSRF, CORS com credenciais) |

## Decisão

Guardar o token no **`sessionStorage`**.

É o equilíbrio entre segurança e usabilidade para o MVP:

- Resolve o risco principal do contexto (sessão "herdada" no computador compartilhado): fechou o navegador, a sessão acaba.
- Não obriga a novo login a cada F5.
- Não exige mudanças na API neste momento.

## Consequências

**Positivas**
- A troca de turno fica mais segura e o histórico de auditoria mais confiável.
- Implementação simples no front-end.

**Negativas / riscos aceitos**
- O token continua legível por JavaScript. Se houver uma falha de XSS (script malicioso injetado na página), o token pode ser roubado. Mitigações: o React escapa conteúdo por padrão; evitar `dangerouslySetInnerHTML`; validar entradas na API; validade curta do token (12h).
- Se a recepcionista apenas trocar de usuário **sem fechar o navegador**, a sessão anterior continua. Mitigação: botão "Sair" visível e treinamento na troca de turno.

**Dívida técnica registrada**
- Migrar para **cookie `httpOnly` + `SameSite`** em uma versão futura, quando houver deploy com domínio próprio. Isso remove o acesso do JavaScript ao token.
- Avaliar **logout automático por inatividade** (ex.: 30 minutos sem uso).
