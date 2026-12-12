<!-- claude-docs-organizer: layout=v2 doctrine=2026-12-12 -->
<!-- Este comentário é removido antes de o arquivo entrar no contexto e não consome tokens. Não o apague: docs-audit.sh o usa para distinguir um layout conforme de um layout divergente. -->

@../AGENTS.md

## Claude Code

O Claude Code carrega automaticamente `.claude/CLAUDE.md`, `.claude/rules/*.md` e `CLAUDE.local.md`. Este arquivo importa o `AGENTS.md` da raiz, que é a base de instruções compartilhada com Codex, Cursor e demais agentes: edite as regras lá para manter todos em sincronia e não as duplique aqui. Os documentos de apoio ficam em `.claude/docs/` e são lidos sob demanda pelo mapa de contexto abaixo.

### Mapa de contexto

- [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) — trabalho ativo, validações e próximos arquivos a ler.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — componentes, fluxos e decisões técnicas.
- [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) — regras de crédito, máquina de estados e máscaras.
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — operação, deploy, troubleshooting e o guard de documentação.
- [docs/SECURITY.md](docs/SECURITY.md) — superfície de segurança, LGPD e regras de segredos.

### Regras específicas do Claude

- Antes de alterar regra de crédito ou transição de status, leia `docs/BUSINESS_RULES.md`.
- Rode apenas os testes do que mudou; a suíte integral (`npm run test:cov`) só quando pedida ou antes de push.
- Deploy e push pedem confirmação explícita.
