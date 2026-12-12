# Arquitetura

Registre apenas fato confirmado por evidência do repositório. Marque explicitamente o que for inferência.

## Visão geral

Monorepo com npm workspaces e dois aplicativos:

```
navegador ──► Next.js (apps/web) ──/api/*──► NestJS (apps/api) ──► MongoDB (+ GridFS)
```

O navegador só conversa com o Next. O `next.config.ts` repassa `/api/*` para a API (`API_URL`), o que mantém o cookie de sessão na mesma origem do site.

## Componentes

### API (`apps/api`)

- `src/domain/` — regras de negócio puras, sem Nest nem Mongoose:
  - `price.ts` — Tabela Price com `decimal.js`.
  - `comprometimento-renda.ts` — limite de 30%.
  - `maquina-estados.ts` — estados, transições, atores e observação obrigatória.
  - `cpf.ts`, `mascara.ts`, `modalidades.ts`.
- `src/common/` — `guards.ts` (JWT e papéis, globais), `decorators.ts` (`@Publico`, `@Papeis`, `@UsuarioAtual`), `cripto.service.ts` (AES-256-GCM e HMAC), `id-valido.pipe.ts`.
- `src/modules/`:
  - `usuarios` — schema, criação de cliente e de funcionário, CPF cifrado. Módulo global.
  - `auth` — cadastro, login, logout, perfil.
  - `admin` — gestão de analistas e criação do administrador inicial.
  - `simulacao` — modalidades e simulação pública.
  - `solicitacoes` — schema, histórico imutável, transições, comentários, apresentador (máscaras), job de expiração.
  - `documentos` — anexos no GridFS.
  - `dashboard` — indicadores por agregação.
- `src/app.setup.ts` — helmet, cookies, validação global, CORS e Swagger; usado pela aplicação e pelos testes de integração.

### Frontend (`apps/web`)

- `src/app/` — rotas: `/`, `/entrar`, `/cadastro`, `/cliente`, `/cliente/nova`, `/cliente/solicitacoes/[id]`, `/analista`, `/analista/solicitacoes/[id]`, `/analista/dashboard`, `/admin`.
- `src/proxy.ts` — redireciona cada perfil para a sua área (convenção `proxy` do Next 16, antigo middleware). É conveniência de navegação; quem autoriza é a API.
- `src/lib/` — `api.ts` (cliente HTTP), `formato.ts` (dinheiro, taxas, datas), `rotas.ts` (regras de navegação), `sessao.tsx` (contexto do usuário), `useDados.ts`, `useSimulacao.ts`.
- `src/components/` — telas e peças reutilizadas; `DetalheSolicitacao.tsx` serve aos três perfis.

## Modelo de dados

| Coleção | Conteúdo |
| --- | --- |
| `usuarios` | nome, e-mail (único), `senhaHash` (bcrypt), papel, `cpfCifrado`, `cpfHash` (único, esparso), ativo |
| `solicitacoes` | cliente, modalidade, valor, prazo, finalidade, renda, simulação de referência, comprometimento, risco, responsável, status, proposta, motivo de reprovação, datas de decisão e contratação, `historico[]` |
| `comentarios` | solicitação, autor, tipo (`COMENTARIO`, `PENDENCIA`, `RESPOSTA`, `EVENTO`), texto, `interno` |
| `documentos.files` / `documentos.chunks` | anexos no GridFS, com metadados de solicitação, tipo e autor |

## Fluxos de dados

- **Simulação:** o frontend envia valor e prazo; a API calcula com a taxa de referência da modalidade e devolve parcela, custo total, juros e comprometimento. O frontend não refaz a conta.
- **Mudança de status:** `SolicitacoesService.transicionar` valida na máquina de estados e executa um único `findOneAndUpdate` condicionado ao status lido, com `$set` do status e `$push` da entrada de histórico. Se outra requisição mudou o status no intervalo, nada é gravado e a resposta é 409.
- **Expiração de proposta:** `expirarVencidas` roda de hora em hora (`ExpiracaoJob`) e também antes de cada leitura de solicitação e do dashboard.
- **Resposta da API:** `SolicitacoesApresentador` monta o JSON aplicando as máscaras conforme quem consulta.

## Dependências internas e externas

- Externa obrigatória: MongoDB.
- Sem serviços de terceiros (não há e-mail, bureau de crédito nem armazenamento externo).

## Decisões técnicas

| Decisão | Motivo |
| --- | --- |
| Dinheiro em centavos inteiros e taxa em pontos-base | Precisão exata; nenhum ponto flutuante é persistido nem usado em conta. |
| Histórico embutido na solicitação | Status e histórico mudam na mesma operação atômica, sem precisar de transação nem de replica set. |
| Proteção do histórico em hooks do schema | Vale para qualquer código que use o model, não só para as rotas. |
| Anexos no GridFS | O disco da hospedagem gratuita é efêmero. |
| Proxy `/api` no Next | Cookie `httpOnly` e `SameSite=Strict` na mesma origem, mesmo com API e frontend em provedores diferentes. |
| Expiração aplicada na leitura além do job | A hospedagem gratuita hiberna; o job sozinho não garantiria os 7 dias. |
| Usuário recarregado a cada requisição | Conta desativada perde o acesso na hora, mesmo com token válido. |
| Nest 11, Mongoose 8, TypeScript 5.9, Jest 29 | Linhas estáveis compatíveis entre si em 12/2026 (`ts-jest` 29 não aceita TypeScript 7). |

## Invariantes e pontos de extensão

- Só `transicionar` altera `status`. Nova transição entra em `TRANSICOES` (`maquina-estados.ts`) com seus atores.
- Nova modalidade entra em `MODALIDADES` (`modalidades.ts`); a simulação, a validação e o dashboard a reconhecem sozinhos.
- Toda resposta com dado de cliente passa pelo apresentador.

## Limites conhecidos e riscos técnicos

- `expirarVencidas` antes de cada leitura custa uma consulta indexada por requisição.
- O limite de requisições é em memória, por instância.
- O dashboard agrega a coleção inteira a cada consulta; em grande volume pede pré-agregação.
