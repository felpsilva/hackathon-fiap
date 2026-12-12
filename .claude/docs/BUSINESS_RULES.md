# Regras de negócio

Fonte de verdade em código: `apps/api/src/domain/`. Este documento explica as regras; se divergir do código, o código e seus testes prevalecem e este texto deve ser corrigido.

## Fluxo de status

| De | Para | Quem dispara | Observação |
| --- | --- | --- | --- |
| Solicitada | Em análise | Analista | opcional |
| Em análise | Pendente de documentação | Analista | obrigatória (o que falta) |
| Pendente de documentação | Em análise | Cliente (responde à pendência) | obrigatória na resposta |
| Em análise | Aprovada | Analista (com proposta) | opcional |
| Em análise | Reprovada | Analista | **obrigatória** (motivo) |
| Aprovada | Contratada | Cliente (aceita) | opcional |
| Aprovada | Cancelada | Cliente (recusa) ou Sistema (expiração) | **obrigatória** |
| Solicitada, Em análise, Pendente de documentação | Cancelada | Cliente (desiste) | **obrigatória** |

Estados finais: Contratada, Reprovada, Cancelada. Nenhuma transição parte deles.

Cada mudança grava no histórico: status anterior, novo status, data e hora, usuário (ou `Sistema`), papel de quem agiu e observação. O histórico só recebe inclusões.

## Simulação (Tabela Price)

- `parcela = PV · i / (1 − (1 + i)^−n)`, com `decimal.js`, arredondada ao centavo (meio para cima).
- Taxa zero: `PV / n`, arredondada para cima.
- Custo total = parcela × número de parcelas. Juros = custo total − valor.
- A simulação usa a taxa de referência da modalidade; a proposta usa a taxa definida pelo analista. A mesma função calcula as duas.
- Exemplo conferido: R$ 10.000,00 a 2% a.m. em 12 parcelas = R$ 945,60.

## Comprometimento de renda

- Limite de 30% da renda mensal informada.
- Ultrapassar o limite **não bloqueia**: marca a solicitação (`acimaDoLimiteRenda`) e a destaca para o analista na fila e no detalhe.
- É calculado na criação (parcela estimada) e de novo na aprovação (parcela da proposta).
- A comparação é feita em inteiros: exatamente 30% não sinaliza; um centavo acima sinaliza.

## Modalidades

Definidas em `modalidades.ts`, cada uma com taxa de referência, faixa de valor e faixa de prazo. Valor ou prazo fora da faixa é recusado na simulação e no registro.

## Proposta

- Só pode ser registrada com a solicitação em análise e com o nível de risco já classificado.
- Contém valor aprovado, taxa mensal e número de parcelas; parcela, custo total e comprometimento são calculados pela API.
- Vale 7 dias. Não aceita nesse prazo, é cancelada pelo sistema, com entrada no histórico (`Sistema`, "Proposta expirada: não foi aceita em 7 dias.").
- Proposta vencida não pode ser aceita, mesmo que o job ainda não tenha rodado.

## Risco e responsável

- Risco: baixo, médio ou alto, classificado pelo analista enquanto a solicitação não está encerrada.
- Quem inicia a análise vira responsável, se ainda não houver um. O responsável pode ser trocado por qualquer analista ativo.
- Classificar risco e atribuir responsável geram um registro interno (comentário do tipo `EVENTO`), invisível ao cliente.

## CPF e contas

- CPF validado pelos dígitos verificadores e único no sistema, com ou sem pontuação.
- O cadastro público cria apenas clientes. Analistas são criados pelo administrador.
- Analista desativado perde o acesso imediatamente e não consegue entrar de novo.

## Quem vê o quê (LGPD)

| Dado | Cliente dono | Analista | Administrador |
| --- | --- | --- | --- |
| CPF | completo | `***.456.789-**` | `***.456.789-**` |
| Renda mensal | completa | completa no detalhe; faixa na lista | sempre em faixa |
| Nível de risco | não vê | vê | vê |
| Anotações internas | não vê | vê | vê |
| Comprovantes anexados | vê os próprios | vê | não vê (403) |
| Solicitações de outros clientes | não vê (404) | vê todas | vê todas |

## Documentos

- Tipos: identidade, comprovante de renda, complementar.
- Formatos: PDF, JPG e PNG, reconhecidos pelo conteúdo do arquivo; até 5 MB.
- Só o cliente dono anexa, e só enquanto a solicitação não está encerrada.
- Só o cliente dono e o analista listam e baixam os comprovantes; o administrador não tem acesso.

## Datas nos filtros

Os filtros de período (fila do analista e dashboard) recebem dias de calendário e os interpretam no horário de Brasília (UTC−3). A data final é inclusiva.

## Dashboard

- Volume solicitado e aprovado, taxa de aprovação (aprovadas ÷ decididas), tempo médio de análise (do registro à decisão), volume contratado, solicitações acima de 30%, e distribuições por modalidade, status e risco.
- Uma solicitação aprovada continua contando como aprovada mesmo que a proposta seja depois recusada ou expire.
