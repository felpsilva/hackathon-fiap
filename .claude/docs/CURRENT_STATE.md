# Estado atual

Mapa de recuperação: o que um agente ou pessoa precisa saber para retomar o projeto sem depender de histórico de conversa nem de memória local da máquina. Mantenha compacto — isto não é changelog.

## Trabalho ativo

- Implementação inicial completa (API, frontend, testes, Docker, documentação), em 12/12/2026.
- **Pendente:** primeiro commit do repositório e deploy em nuvem (Render + Vercel + MongoDB Atlas). O deploy depende de contas e segredos da pessoa responsável; o passo a passo está em [RUNBOOK.md](RUNBOOK.md).

## Estado visível

- Cliente: cadastro, login, simulação, solicitação com anexos, acompanhamento, resposta a pendência, comentários, aceite/recusa de proposta, cancelamento, histórico.
- Analista: fila com filtros e paginação, risco, responsável, pedido de documentos, aprovação com proposta, reprovação, comentários e anotações internas, dashboard.
- Administrador: cadastro, desativação e reativação de analistas; consulta de solicitações e dashboard.
- API documentada no Swagger em `/docs`.

## Validações que comprovam o estado

Executadas em 12/12/2026:

- `npm run lint`: sem erros nos dois apps.
- API: 242 testes passando; cobertura de 98% das linhas e 89% dos desvios.
- Frontend: 144 testes passando; cobertura de 99% das linhas e 96% dos desvios.
- `docker compose up --build`: os três serviços sobem saudáveis; `node scripts/e2e.mjs .env` (ponta a ponta pelo proxy do frontend) passou em 37 verificações (cadastro, simulação, solicitação com anexos, análise, proposta, contratação, controle de acesso, máscaras, dashboard, redirecionamento por perfil, Swagger).
- Navegador real (Chromium via Playwright) contra o mesmo ambiente: cadastro, solicitação com anexos e download, cadastro de analista pelo administrador, análise com proposta, dashboard, aceite e saída, sem erro de hidratação. O roteiro de navegador não está versionado.

## Bloqueios, riscos e lacunas conhecidas

- Deploy não realizado; os limites atuais dos planos gratuitos devem ser conferidos antes de configurar.
- Sem recuperação de senha, sem troca de senha pelo usuário e sem notificações por e-mail.
- A imutabilidade do histórico vale para todo acesso pelo model do Mongoose; quem tiver acesso direto ao banco pode alterá-lo (ver [SECURITY.md](SECURITY.md)).
- O executor dirigido de testes (`scripts/test-changed.sh`) compara com o upstream; enquanto o branch não tiver upstream, ele roda os testes de tudo que existe.

## Próximos documentos e arquivos a ler

- [BUSINESS_RULES.md](BUSINESS_RULES.md) antes de tocar em regra de crédito ou status.
- `apps/api/src/domain/` — regras puras (Price, CPF, máscaras, máquina de estados, comprometimento, modalidades).
- `apps/api/src/modules/solicitacoes/solicitacoes.service.ts` — único ponto que muda status.
- `apps/web/src/components/DetalheSolicitacao.tsx` — tela central dos dois perfis.
