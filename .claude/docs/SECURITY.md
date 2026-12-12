# Segurança

Documente a superfície real do projeto. Nunca registre segredo, token, credencial ou endpoint privado desnecessário neste arquivo nem em qualquer outro documento.

## Modelo de ameaças

| Ameaça | Controle |
| --- | --- |
| Cliente acessando dados de outro cliente | Checagem de dono em toda leitura e ação (`SolicitacoesService.obter`), inclusive anexos; resposta 404 sem revelar existência. |
| Escalada de privilégio | Guard global de papéis; cadastro público só cria cliente; DTOs rejeitam campos extras (`forbidNonWhitelisted`). |
| Adulteração do histórico | Sem rota de edição ou exclusão; hooks do schema bloqueiam `$set`, `$pull`, `$pop`, `$unset`, substituição e exclusão. |
| Força bruta no login | Limite de tentativas por IP nas rotas de autenticação; mesma mensagem para e-mail inexistente e senha errada. |
| Roubo de sessão por script | Token em cookie `httpOnly`, `SameSite=Strict`, `Secure` em produção. |
| Upload malicioso | Tipo reconhecido pelo conteúdo, limite de 5 MB, nome higienizado, download como anexo com `nosniff`. |
| Vazamento de dados pessoais | CPF cifrado em repouso; máscaras aplicadas no servidor; dados pessoais fora dos logs. |
| Redirecionamento aberto no login | `destinoSeguro` só aceita caminhos internos permitidos ao perfil. |

## Dados sensíveis

- **CPF:** cifrado com AES-256-GCM (`cpfCifrado`) e indexado por HMAC-SHA256 (`cpfHash`) para garantir unicidade sem guardar o valor em claro.
- **Senha:** hash bcrypt.
- **Renda mensal:** guardada em claro (usada em cálculos e filtros) e mascarada na saída conforme o perfil. Lacuna conhecida.
- **Documentos:** no GridFS, acessíveis apenas por rota autenticada, ao cliente dono e ao analista. O administrador não lista nem baixa comprovantes.

A tabela de quem vê o quê está em [BUSINESS_RULES.md](BUSINESS_RULES.md).

## Segredos e configuração

- Segredos ficam em variáveis de ambiente; `.env` é ignorado pelo git e gerado por `scripts/gerar-env.sh`.
- `JWT_SECRET` e `DATA_ENCRYPTION_KEY` exigem 32 caracteres ou mais; a API não sobe sem eles.
- Trocar `DATA_ENCRYPTION_KEY` torna ilegíveis os CPFs já gravados e quebra a checagem de unicidade. Não há rotação automática.
- `COOKIE_SECURE=true` e `TRUST_PROXY` correto são obrigatórios em produção.

## Autenticação e autorização

- JWT HS256 com validade de 8 horas, aceito por cabeçalho `Authorization: Bearer` ou pelo cookie.
- `JwtAuthGuard` (global) recarrega o usuário do banco a cada requisição e recusa contas inativas.
- `PapeisGuard` (global) aplica `@Papeis(...)`. Rotas sem autenticação precisam de `@Publico()` explícito.
- Papéis: `CLIENTE`, `ANALISTA`, `ADMIN`. Só o analista decide solicitações; só o administrador gerencia analistas.
- O `proxy.ts` do frontend decide navegação lendo o token sem verificar assinatura. Ele não é controle de acesso.

## Cadeia de suprimentos

- Dependências fixadas em `package-lock.json`; imagens Docker em `node:22-alpine` e `mongo:7`, executando como usuário sem privilégios.
- Não há verificação automática de vulnerabilidades configurada. Lacuna conhecida.

## Cuidados para agentes e contribuidores

- Não crie rota, script ou método que edite ou apague `historico`, nem que exclua solicitações.
- Não devolva `cpfCifrado`, `cpfHash` nem `senhaHash` em nenhuma resposta; toda resposta com dado de cliente passa pelo apresentador.
- Não registre CPF, renda, senha ou token em logs ou mensagens de erro.
- Acesso direto ao banco contorna a proteção do histórico: restrinja as credenciais do MongoDB à aplicação.
