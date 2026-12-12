/** Máquina de estados da solicitação de crédito: única fonte das transições permitidas. */
export enum StatusSolicitacao {
  SOLICITADA = 'SOLICITADA',
  EM_ANALISE = 'EM_ANALISE',
  PENDENTE_DOCUMENTACAO = 'PENDENTE_DOCUMENTACAO',
  APROVADA = 'APROVADA',
  REPROVADA = 'REPROVADA',
  CONTRATADA = 'CONTRATADA',
  CANCELADA = 'CANCELADA',
}

/** Quem pode disparar uma transição. SISTEMA é o job de expiração de proposta. */
export enum Ator {
  CLIENTE = 'CLIENTE',
  ANALISTA = 'ANALISTA',
  SISTEMA = 'SISTEMA',
}

export interface Transicao {
  de: StatusSolicitacao;
  para: StatusSolicitacao;
  atores: ReadonlyArray<Ator>;
  observacaoObrigatoria: boolean;
}

const S = StatusSolicitacao;

export const TRANSICOES: ReadonlyArray<Transicao> = [
  { de: S.SOLICITADA, para: S.EM_ANALISE, atores: [Ator.ANALISTA], observacaoObrigatoria: false },
  { de: S.EM_ANALISE, para: S.PENDENTE_DOCUMENTACAO, atores: [Ator.ANALISTA], observacaoObrigatoria: true },
  { de: S.PENDENTE_DOCUMENTACAO, para: S.EM_ANALISE, atores: [Ator.CLIENTE], observacaoObrigatoria: false },
  { de: S.EM_ANALISE, para: S.APROVADA, atores: [Ator.ANALISTA], observacaoObrigatoria: false },
  { de: S.EM_ANALISE, para: S.REPROVADA, atores: [Ator.ANALISTA], observacaoObrigatoria: true },
  { de: S.APROVADA, para: S.CONTRATADA, atores: [Ator.CLIENTE], observacaoObrigatoria: false },
  { de: S.APROVADA, para: S.CANCELADA, atores: [Ator.CLIENTE, Ator.SISTEMA], observacaoObrigatoria: true },
  { de: S.SOLICITADA, para: S.CANCELADA, atores: [Ator.CLIENTE], observacaoObrigatoria: true },
  { de: S.EM_ANALISE, para: S.CANCELADA, atores: [Ator.CLIENTE], observacaoObrigatoria: true },
  { de: S.PENDENTE_DOCUMENTACAO, para: S.CANCELADA, atores: [Ator.CLIENTE], observacaoObrigatoria: true },
];

export const ESTADOS_FINAIS: ReadonlyArray<StatusSolicitacao> = [S.CONTRATADA, S.REPROVADA, S.CANCELADA];

export const ROTULOS_STATUS: Readonly<Record<StatusSolicitacao, string>> = {
  [S.SOLICITADA]: 'Solicitada',
  [S.EM_ANALISE]: 'Em análise',
  [S.PENDENTE_DOCUMENTACAO]: 'Pendente de documentação',
  [S.APROVADA]: 'Aprovada',
  [S.REPROVADA]: 'Reprovada',
  [S.CONTRATADA]: 'Contratada',
  [S.CANCELADA]: 'Cancelada',
};

export type MotivoTransicaoInvalida = 'TRANSICAO_INEXISTENTE' | 'ATOR_NAO_AUTORIZADO' | 'OBSERVACAO_OBRIGATORIA';

export class ErroTransicao extends Error {
  constructor(
    public readonly motivo: MotivoTransicaoInvalida,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export function ehEstadoFinal(status: StatusSolicitacao): boolean {
  return ESTADOS_FINAIS.includes(status);
}

export function transicoesPossiveis(de: StatusSolicitacao, ator: Ator): StatusSolicitacao[] {
  return TRANSICOES.filter((t) => t.de === de && t.atores.includes(ator)).map((t) => t.para);
}

/**
 * Valida uma transição. Lança ErroTransicao quando a mudança não existe no
 * fluxo, quando o ator não pode dispará-la ou quando falta a observação
 * obrigatória (reprovações, cancelamentos e pedidos de documentação).
 */
export function validarTransicao(
  de: StatusSolicitacao,
  para: StatusSolicitacao,
  ator: Ator,
  observacao?: string | null,
): Transicao {
  const transicao = TRANSICOES.find((t) => t.de === de && t.para === para);
  if (!transicao) {
    throw new ErroTransicao(
      'TRANSICAO_INEXISTENTE',
      `Não é possível mudar de "${ROTULOS_STATUS[de]}" para "${ROTULOS_STATUS[para]}".`,
    );
  }
  if (!transicao.atores.includes(ator)) {
    throw new ErroTransicao(
      'ATOR_NAO_AUTORIZADO',
      `Este perfil não pode mudar a solicitação de "${ROTULOS_STATUS[de]}" para "${ROTULOS_STATUS[para]}".`,
    );
  }
  if (transicao.observacaoObrigatoria && !(observacao ?? '').trim()) {
    throw new ErroTransicao('OBSERVACAO_OBRIGATORIA', 'A observação é obrigatória para esta mudança de status.');
  }
  return transicao;
}
