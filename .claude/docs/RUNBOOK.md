# Runbook

Procedimentos recorrentes de operação, manutenção e diagnóstico. Documente apenas comando comprovado por manifesto, script, CI ou execução real.

## Ambientes

| Ambiente | Como sobe | Endereços |
| --- | --- | --- |
| Local com Docker | `bash scripts/gerar-env.sh && docker compose up --build` | frontend `:3000`, Swagger `:3001/docs` |
| Desenvolvimento | `npm run dev:api` e `npm run dev:web`, com um MongoDB em `MONGODB_URI` | os mesmos |
| Produção | Ainda não criada (ver "Deploy e rollback") | — |

## Deploy e rollback

**Situação em 12/12/2026: o deploy não foi executado.** O roteiro abaixo foi preparado, não comprovado; confira os limites atuais dos planos gratuitos antes de começar.

1. **MongoDB Atlas:** crie um cluster gratuito, um usuário de banco só para a aplicação e libere o acesso de rede. Guarde a string de conexão.
2. **Render (API):** crie um Blueprint a partir do repositório; o `render.yaml` define o serviço Docker `aprova-ai-api` com health check em `/saude`. Preencha `MONGODB_URI`, `ADMIN_EMAIL` e `ADMIN_PASSWORD`. `JWT_SECRET` e `DATA_ENCRYPTION_KEY` são gerados pelo Render. Guarde uma cópia de `DATA_ENCRYPTION_KEY`: sem ela os CPFs gravados ficam ilegíveis.
3. **Vercel (frontend):** importe o repositório com diretório raiz `apps/web` e defina `API_URL` com o endereço público da API no Render. `API_URL` é lida no build: ao mudar, refaça o deploy.
4. **Conferência:** rode `node scripts/e2e.mjs <arquivo-com-ADMIN_EMAIL-e-ADMIN_PASSWORD> <url-do-site> <url-da-api>` e percorra um pedido pelo navegador. Confira em especial: o limite de login não deve atingir todos os usuários ao mesmo tempo (`TRUST_PROXY`), e o envio de um arquivo próximo de 5 MB deve passar pelo proxy da Vercel.

Rollback: Render e Vercel permitem voltar para um deploy anterior pelo painel. Não há migrações de banco; uma versão anterior lê os mesmos dados.

Observação: no plano gratuito do Render o serviço hiberna sem uso e a primeira requisição depois disso demora. A expiração de propostas não depende do job nesse período (ver "Rotinas recorrentes").

## Rotinas recorrentes

- **Expiração de propostas:** `ExpiracaoJob` roda de hora em hora e cancela propostas aprovadas há mais de 7 dias. A mesma verificação roda antes de cada leitura de solicitação, então o prazo vale mesmo com o serviço hibernado.
- **Administrador inicial:** criado na subida da API quando não existe nenhum administrador e `ADMIN_EMAIL` e `ADMIN_PASSWORD` estão definidos. Mudar essas variáveis depois não altera o administrador existente.

## Troubleshooting

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| API não sobe: "JWT_SECRET deve ter pelo menos 32 caracteres" ou "DATA_ENCRYPTION_KEY…" | Segredo ausente ou curto | Rode `bash scripts/gerar-env.sh` ou defina as variáveis. |
| Login funciona no Swagger, mas o site não mantém a sessão | `COOKIE_SECURE=true` em HTTP, ou `API_URL` errada no build do frontend | Em `http://localhost` use `COOKIE_SECURE=false`; confira `API_URL` e refaça o build. |
| Erro 429 para todos os usuários em produção | `TRUST_PROXY` baixo: a API enxerga o IP do proxy | Ajuste `TRUST_PROXY` ao número de proxies (2 em Vercel + Render). |
| CPFs ilegíveis ou cadastro aceitando CPF repetido | `DATA_ENCRYPTION_KEY` foi trocada | Restaure a chave original. |
| Testes de integração demoram na primeira vez | Download do binário do MongoDB em memória | Aguarde; fica em cache. |
| `docker compose up` falha pedindo `.env` | Arquivo não gerado | `bash scripts/gerar-env.sh`. |

Diagnóstico rápido:

```bash
node scripts/e2e.mjs .env               # roteiro de ponta a ponta no ambiente local (cria dados de teste)
docker compose ps
docker compose logs api --tail 50
curl http://localhost:3001/saude        # {"status":"ok","banco":"conectado"}
```

## Guard de documentação como Definition of Done

Toda implementação atualiza a documentação no mesmo commit. A regra está em `AGENTS.md`; a verificação mecânica tem três peças:

| Peça | Papel |
| --- | --- |
| `scripts/check-docs-update.sh` | núcleo compartilhado; decide bloquear ou liberar |
| `.githooks/commit-msg` | ponto autoritativo; índice final, qualquer ferramenta ou pessoa |
| `.claude/hooks/require-docs-update.sh` | hook `PreToolUse`; antecipa o bloqueio dentro da sessão do Claude Code |

O que o guard vigia está em `.claude/docs-paths.txt`. Mantenha a lista estreita: um guard que dispara em mudança cosmética cria o hábito do `--no-verify`.

Ativação, uma vez por clone:

```bash
git config core.hooksPath .githooks
```

Escape legítimo: `[skip-docs]` na mensagem de commit, quando a alteração comprovadamente não muda o estado documentado. `git commit --no-verify` desliga o hook nativo, mas não o hook `PreToolUse` do Claude Code.

Diagnóstico:

```bash
git config --get core.hooksPath          # deve responder .githooks
sh scripts/check-docs-update.sh ''       # avalia o índice corrente
```

## Portão de testes

O push é bloqueado quando há implementação sem teste no mesmo intervalo ou quando um comando de `.claude/tests-suite.txt` falha. As peças são `scripts/check-tests-pass.sh`, `.githooks/pre-push` e `.claude/hooks/require-tests-pass.sh`.

- Portão (a cada push): `npm run lint` e `bash scripts/test-changed.sh`, que roda os testes alterados e os que alcançam os arquivos alterados em relação ao upstream.
- Suíte integral (só quando pedida): `npm run test:cov`, com limite de 80% de cobertura em cada app.
- Escape de emergência: `TESTS_GATE_BYPASS='motivo' git push`. Fica registrado e deixa débito até uma execução verde.

## Observabilidade, backups e jobs

- Logs: saída padrão dos contêineres (`docker compose logs`), sem dados pessoais.
- Saúde: `GET /saude`.
- Backups: não configurados. No Atlas gratuito não há backup automático; exporte com `mongodump` se precisar. Lacuna conhecida.
