import { Schema } from 'mongoose';

export class ErroHistoricoImutavel extends Error {}

const CAMPO = 'historico';
const tocaHistorico = (caminho: string): boolean => caminho === CAMPO || caminho.startsWith(`${CAMPO}.`);

/**
 * Diz se um update do MongoDB altera o histórico de outra forma que não a
 * inclusão simples de uma entrada ($push de um único objeto).
 */
export function violaHistorico(update: unknown): boolean {
  if (!update || typeof update !== 'object') {
    return false;
  }
  if (Array.isArray(update)) {
    // Pipelines de atualização poderiam reescrever o array inteiro.
    return true;
  }
  for (const [chave, operando] of Object.entries(update as Record<string, unknown>)) {
    if (!chave.startsWith('$')) {
      if (tocaHistorico(chave)) {
        return true;
      }
      continue;
    }
    if (!operando || typeof operando !== 'object') {
      continue;
    }
    for (const [caminho, valor] of Object.entries(operando as Record<string, unknown>)) {
      if (!tocaHistorico(caminho)) {
        continue;
      }
      const inclusaoSimples =
        chave === '$push' &&
        caminho === CAMPO &&
        !!valor &&
        typeof valor === 'object' &&
        !Array.isArray(valor) &&
        !Object.keys(valor).some((k) => k.startsWith('$'));
      if (!inclusaoSimples) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Torna o histórico da solicitação somente-inclusão no nível do schema:
 * bloqueia edição, remoção e substituição de entradas, e a exclusão da própria
 * solicitação. Vale para qualquer código que use o model do Mongoose.
 */
export function protegerHistorico(schema: Schema): void {
  const atualizacoes = ['updateOne', 'updateMany', 'findOneAndUpdate'] as const;
  for (const operacao of atualizacoes) {
    schema.pre(operacao, function (next) {
      if (violaHistorico(this.getUpdate())) {
        return next(new ErroHistoricoImutavel('O histórico de status é imutável: só é permitido incluir entradas.'));
      }
      next();
    });
  }

  const substituicoes = ['replaceOne', 'findOneAndReplace'] as const;
  for (const operacao of substituicoes) {
    schema.pre(operacao, function (next) {
      next(new ErroHistoricoImutavel('Solicitações não podem ser substituídas: o histórico seria perdido.'));
    });
  }

  const exclusoes = ['deleteOne', 'deleteMany', 'findOneAndDelete'] as const;
  for (const operacao of exclusoes) {
    schema.pre(operacao, function (next) {
      next(new ErroHistoricoImutavel('Solicitações não podem ser excluídas: o histórico é permanente.'));
    });
  }
  schema.pre('deleteOne', { document: true, query: false }, function (next) {
    next(new ErroHistoricoImutavel('Solicitações não podem ser excluídas: o histórico é permanente.'));
  });

  schema.pre('save', function (next) {
    if (!this.isNew && this.isModified(CAMPO)) {
      return next(new ErroHistoricoImutavel('O histórico de status é imutável: só é permitido incluir entradas.'));
    }
    next();
  });
}
