# Aprova Aí

Plataforma de solicitação e análise de crédito. O cliente simula, solicita e acompanha o pedido; o analista avalia e decide de forma organizada e auditável; o administrador gerencia os analistas.

## O que a plataforma faz

| Perfil | Pode |
| --- | --- |
| **Cliente** | Criar conta (nome, CPF, e-mail, senha), simular crédito, registrar solicitação com renda e comprovantes, acompanhar o andamento, responder pendências, comentar, aceitar ou recusar a proposta, cancelar antes da contratação e consultar o histórico. |
| **Analista** | Ver todas as solicitações, filtrar (modalidade, status, risco, faixa de valor, período, responsável, comprometimento acima de 30%), classificar risco, atribuir responsável, pedir documentação, aprovar com proposta (valor, taxa, parcelas) ou reprovar com motivo, comentar (inclusive anotações internas) e consultar o dashboard. |
| **Administrador** | Cadastrar, desativar e reativar analistas; consultar solicitações e dashboard (sem decidir e sem acesso aos comprovantes). |

Modalidades: empréstimo pessoal, consignado, financiamento de veículo, aumento de limite do cartão, capital de giro, crédito com garantia de imóvel e antecipação do saque-aniversário do FGTS.

## Stack

- **API:** NestJS 11, TypeScript, Mongoose 8, JWT, Swagger, `decimal.js`.
- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS 4.
- **Banco:** MongoDB 7 (anexos no GridFS).
- **Testes:** Jest (unitários e de integração com `supertest` e `mongodb-memory-server`; Testing Library no frontend).
- **Infra:** Docker, Docker Compose; deploy previsto em Render (API), Vercel (frontend) e MongoDB Atlas.

## Estrutura

```
apps/api    API NestJS — src/domain (regras puras), src/modules (um módulo por contexto), test (integração)
apps/web    Frontend Next.js — src/app (rotas), src/components, src/lib
scripts     gerar-env.sh, test-changed.sh e os guards de documentação e testes
.claude     instruções e documentação para agentes e pessoas (docs/, rules/)
```

## Rodar com Docker

Pré-requisitos: Docker com Compose e Node 22 (usado só para gerar os segredos).

```bash
bash scripts/gerar-env.sh      # cria o .env com segredos aleatórios e a senha do administrador
docker compose up --build
```

- Frontend: <http://localhost:3000>
- Swagger: <http://localhost:3001/docs>
- Administrador inicial: e-mail em `ADMIN_EMAIL` e senha em `ADMIN_PASSWORD`, no `.env`. Entre com ele para cadastrar o primeiro analista.

## Rodar em desenvolvimento

```bash
npm install
bash scripts/gerar-env.sh
docker run -d --name aprova-ai-mongo -p 27017:27017 mongo:7   # ou um MongoDB local
npm run dev:api     # http://localhost:3001
npm run dev:web     # http://localhost:3000
```

O frontend repassa `/api/*` para a API (`API_URL`), então o navegador fala com uma única origem.

## Testes

```bash
npm run lint                               # checagem de tipos dos dois apps
npm run test:api -- src/domain             # só uma parte da API
npm run test:web -- src/components         # só uma parte do frontend
bash scripts/test-changed.sh               # só os testes ligados ao que mudou
npm run test:cov                           # suíte integral com cobertura (limite de 80% por app)
node scripts/e2e.mjs .env                  # ponta a ponta contra o docker compose em execução
```

Os testes de integração da API sobem um MongoDB em memória; a primeira execução baixa o binário (cerca de 80 MB).

Última medição (12/12/2026): API com 242 testes e 98% de linhas / 89% de desvios; frontend com 144 testes e 99% de linhas / 96% de desvios.

## Variáveis de ambiente

Modelo completo em [`.env.example`](.env.example). As principais:

| Variável | Uso |
| --- | --- |
| `MONGODB_URI` | Conexão com o MongoDB. |
| `JWT_SECRET` | Assinatura do token (mínimo de 32 caracteres). |
| `DATA_ENCRYPTION_KEY` | Cifra do CPF em repouso e hash de unicidade (mínimo de 32 caracteres). Trocar esta chave invalida os CPFs já gravados. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador criado na primeira subida. |
| `COOKIE_SECURE` | `true` em produção (HTTPS). |
| `TRUST_PROXY` | Número de proxies à frente da API. |
| `API_URL` | Endereço da API visto pelo servidor do Next, lido no build. |

## Onde continuar

- [Estado atual](.claude/docs/CURRENT_STATE.md)
- [Arquitetura](.claude/docs/ARCHITECTURE.md)
- [Regras de negócio](.claude/docs/BUSINESS_RULES.md)
- [Operação e deploy](.claude/docs/RUNBOOK.md)
- [Segurança e LGPD](.claude/docs/SECURITY.md)
- [Orientações para agentes](AGENTS.md)

Depois de clonar, ative os hooks do repositório (documentação e testes como critério de conclusão):

```bash
git config core.hooksPath .githooks
```

## Limitações conhecidas

- O deploy em nuvem ainda não foi feito; o passo a passo está no runbook.
- Não há recuperação de senha nem troca de senha pelo próprio usuário.
- Não há notificação por e-mail: o cliente acompanha o pedido pela plataforma.
- A renda mensal fica em claro no banco (é usada em cálculos e filtros) e é mascarada na saída da API.
