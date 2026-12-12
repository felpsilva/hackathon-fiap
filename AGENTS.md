# Orientações do repositório — Aprova Aí

Base de instruções compartilhada por todos os agentes. O Claude Code a lê através de `.claude/CLAUDE.md`, que a importa com `@../AGENTS.md`; Codex, Cursor e demais ferramentas leem este arquivo diretamente. Regra que vale para todos vive aqui e em nenhum outro lugar.

## Expectativas do repositório

Aprova Aí é uma plataforma de solicitação e análise de crédito: clientes simulam, solicitam e acompanham pedidos; analistas avaliam e decidem; administradores gerenciam analistas. O domínio é regulado, então estas regras não podem ser quebradas por nenhuma alteração:

- Valores monetários são inteiros em centavos; taxas são pontos-base mensais. Nunca persista nem calcule dinheiro com ponto flutuante: use `decimal.js` através de `apps/api/src/domain/price.ts`.
- Toda mudança de status passa pela máquina de estados em `apps/api/src/domain/maquina-estados.ts` e grava uma entrada no histórico na mesma operação atômica. O histórico só recebe inclusões; não crie rota, método nem script que edite ou apague entradas.
- CPF e renda só saem da API mascarados para quem não é o dono do dado. A máscara é aplicada no servidor, nunca apenas no frontend.
- Cliente só acessa as próprias solicitações e anexos. Comprovantes só são entregues ao cliente dono e ao analista, nunca ao administrador. Status, risco, responsável e proposta só são alterados por analista. Analistas só são criados por administrador.
- Ultrapassar 30% de comprometimento de renda sinaliza a solicitação ao analista; não a bloqueia.

Regras de negócio completas: `.claude/docs/BUSINESS_RULES.md`.

## Mapa de contexto

- `README.md` — porta de entrada humana.
- `.claude/docs/CURRENT_STATE.md` — estado atual e trabalho ativo.
- `.claude/docs/ARCHITECTURE.md` — arquitetura e decisões.
- `.claude/docs/BUSINESS_RULES.md` — regras de negócio e fluxo de status.
- `.claude/docs/RUNBOOK.md` — operação, deploy e procedimentos.
- `.claude/docs/SECURITY.md` — segurança e LGPD.

## Comandos do projeto

Executados na raiz (npm workspaces, Node 22):

```bash
npm install                 # instala api e web
npm run dev:api             # API NestJS em http://localhost:3001 (Swagger em /docs)
npm run dev:web             # Next.js em http://localhost:3000
npm run build               # build dos dois apps
npm run lint                # checagem de tipos dos dois apps
npm run test:api            # testes da API
npm run test:web            # testes do frontend
npm run test:cov            # suíte integral com cobertura (limite de 80%)
docker compose up --build   # mongo + api + web
```

Para rodar só o que mudou: `npm run test:api -- <caminho-ou-padrão>` ou `npm run test:web -- <caminho-ou-padrão>`.

## Convenções

- TypeScript estrito. Código, nomes de domínio, mensagens e documentação em português; termos técnicos de framework em inglês.
- API: um módulo Nest por contexto em `apps/api/src/modules/`; regra de negócio pura em `apps/api/src/domain/`, sem dependência do Nest nem do Mongoose.
- Toda rota tem DTO validado com `class-validator` e anotações do Swagger.
- Web: App Router em `apps/web/src/app/`; chamadas à API passam por `apps/web/src/lib/api.ts`; valores monetários chegam em centavos e são formatados por `apps/web/src/lib/formato.ts`.
- Testes ficam ao lado do código (`*.spec.ts` na API, `*.test.tsx` na web); testes de integração da API em `apps/api/test/`.
- Commits no padrão Conventional Commits.

## Segurança e limites

- Nunca versione segredos. Variáveis ficam em `.env` (ignorado); o modelo é `.env.example`.
- Não registre CPF, renda, senha nem token em logs, mensagens de erro ou documentação.
- Deploy, criação de recursos em nuvem e push para o remoto exigem confirmação da pessoa responsável.

## Documentação obrigatória em toda implementação

Toda implementação atualiza, no mesmo commit, a documentação que reflete o estado do projeto: no mínimo `.claude/docs/CURRENT_STATE.md`, mais o documento aplicável entre `ARCHITECTURE.md`, `BUSINESS_RULES.md`, `RUNBOOK.md`, `SECURITY.md` e `README.md`.

Esta regra é verificada mecanicamente, não apenas sugerida. `scripts/check-docs-update.sh` é o núcleo compartilhado; o hook nativo `.githooks/commit-msg` é o ponto autoritativo, porque roda com o índice final e vale para qualquer ferramenta ou pessoa; o hook `PreToolUse` em `.claude/hooks/require-docs-update.sh` antecipa o bloqueio dentro da sessão do Claude Code.

Quando a alteração comprovadamente não muda o estado documentado, acrescente `[skip-docs]` à mensagem de commit. Não use `--no-verify`: a garantia depende deste guard.

## Testes obrigatórios em toda implementação

Nenhuma funcionalidade ou mudança de comportamento é concluída sem teste automatizado de regressão que falhe sem a mudança e passe com ela.

O portão roda a cada push e é dirigido: `npm run lint` e `bash scripts/test-changed.sh`, que executa os testes alterados e os que alcançam os arquivos alterados em relação ao upstream. Um push com implementação e nenhum teste no mesmo intervalo é bloqueado. A suíte integral (`npm run test:cov`, com limite de 80% de cobertura por app) roda apenas quando pedida explicitamente.

Esta regra é verificada mecanicamente. `scripts/check-tests-pass.sh` é o núcleo compartilhado; o hook nativo `.githooks/pre-push` é o ponto autoritativo, porque vale para qualquer ferramenta ou pessoa que use este clone; o hook `PreToolUse` em `.claude/hooks/require-tests-pass.sh` antecipa o bloqueio dentro da sessão do Claude Code e continua valendo com `--no-verify`. Os comandos do portão estão em `.claude/tests-suite.txt` e o que conta como implementação e como teste está em `.claude/tests-paths.txt`.

Para entrega emergencial — incidente em produção, hotfix crítico, sistema de que a suíte depende indisponível — declare o motivo: `TESTS_GATE_BYPASS='motivo' git push`. Motivo vazio não libera. O uso fica registrado em `.git/tests-gate-bypass.log` e deixa débito até que uma execução verde do portão o quite.

Use a skill `e2e-suite-tests` para criar os testes que faltam, declarar a suíte e instalar ou corrigir o portão.

### Preparo do clone

Uma vez por clone, para ativar os hooks nativos:

```bash
git config core.hooksPath .githooks
```

## Critérios de conclusão

Uma tarefa só está concluída quando a documentação foi atualizada, o guard passa e as validações abaixo foram executadas e reportadas:

- `npm run lint` sem erros.
- Testes do que mudou passando (`npm run test:api -- <padrão>` / `npm run test:web -- <padrão>`).
- Cobertura global de 80% mantida nos dois apps (`npm run test:cov`), quando a suíte integral for pedida.
- Rotas novas ou alteradas visíveis no Swagger (`/docs`).
