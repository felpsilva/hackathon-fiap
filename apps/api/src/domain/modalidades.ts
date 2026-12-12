/** Modalidades de crédito oferecidas e seus parâmetros comerciais. */
export enum Modalidade {
  EMPRESTIMO_PESSOAL = 'EMPRESTIMO_PESSOAL',
  CONSIGNADO = 'CONSIGNADO',
  FINANCIAMENTO_VEICULO = 'FINANCIAMENTO_VEICULO',
  AUMENTO_LIMITE_CARTAO = 'AUMENTO_LIMITE_CARTAO',
  CAPITAL_GIRO = 'CAPITAL_GIRO',
  GARANTIA_IMOVEL = 'GARANTIA_IMOVEL',
  ANTECIPACAO_FGTS = 'ANTECIPACAO_FGTS',
}

export interface ConfigModalidade {
  modalidade: Modalidade;
  nome: string;
  descricao: string;
  /** Taxa de referência usada na simulação, em pontos-base ao mês (199 = 1,99% a.m.). */
  taxaMensalBps: number;
  valorMinimoCentavos: number;
  valorMaximoCentavos: number;
  prazoMinimo: number;
  prazoMaximo: number;
}

const reais = (valor: number): number => valor * 100;

export const MODALIDADES: Readonly<Record<Modalidade, ConfigModalidade>> = {
  [Modalidade.EMPRESTIMO_PESSOAL]: {
    modalidade: Modalidade.EMPRESTIMO_PESSOAL,
    nome: 'Empréstimo pessoal',
    descricao: 'Crédito sem garantia para uso livre.',
    taxaMensalBps: 399,
    valorMinimoCentavos: reais(500),
    valorMaximoCentavos: reais(50_000),
    prazoMinimo: 3,
    prazoMaximo: 48,
  },
  [Modalidade.CONSIGNADO]: {
    modalidade: Modalidade.CONSIGNADO,
    nome: 'Crédito consignado',
    descricao: 'Parcelas descontadas direto da folha ou do benefício.',
    taxaMensalBps: 179,
    valorMinimoCentavos: reais(1_000),
    valorMaximoCentavos: reais(150_000),
    prazoMinimo: 6,
    prazoMaximo: 96,
  },
  [Modalidade.FINANCIAMENTO_VEICULO]: {
    modalidade: Modalidade.FINANCIAMENTO_VEICULO,
    nome: 'Financiamento de veículo',
    descricao: 'Crédito para compra de veículo novo ou usado.',
    taxaMensalBps: 189,
    valorMinimoCentavos: reais(5_000),
    valorMaximoCentavos: reais(300_000),
    prazoMinimo: 12,
    prazoMaximo: 60,
  },
  [Modalidade.AUMENTO_LIMITE_CARTAO]: {
    modalidade: Modalidade.AUMENTO_LIMITE_CARTAO,
    nome: 'Aumento de limite do cartão',
    descricao: 'Ampliação do limite do cartão de crédito.',
    taxaMensalBps: 599,
    valorMinimoCentavos: reais(200),
    valorMaximoCentavos: reais(30_000),
    prazoMinimo: 1,
    prazoMaximo: 24,
  },
  [Modalidade.CAPITAL_GIRO]: {
    modalidade: Modalidade.CAPITAL_GIRO,
    nome: 'Capital de giro (MEI e pequenas empresas)',
    descricao: 'Recursos para o dia a dia do negócio.',
    taxaMensalBps: 249,
    valorMinimoCentavos: reais(2_000),
    valorMaximoCentavos: reais(200_000),
    prazoMinimo: 6,
    prazoMaximo: 36,
  },
  [Modalidade.GARANTIA_IMOVEL]: {
    modalidade: Modalidade.GARANTIA_IMOVEL,
    nome: 'Crédito com garantia de imóvel',
    descricao: 'Taxas menores com um imóvel como garantia.',
    taxaMensalBps: 129,
    valorMinimoCentavos: reais(30_000),
    valorMaximoCentavos: reais(2_000_000),
    prazoMinimo: 24,
    prazoMaximo: 240,
  },
  [Modalidade.ANTECIPACAO_FGTS]: {
    modalidade: Modalidade.ANTECIPACAO_FGTS,
    nome: 'Antecipação do saque-aniversário do FGTS',
    descricao: 'Receba agora parcelas futuras do saque-aniversário.',
    taxaMensalBps: 159,
    valorMinimoCentavos: reais(300),
    valorMaximoCentavos: reais(50_000),
    prazoMinimo: 1,
    prazoMaximo: 12,
  },
};

export class ErroModalidade extends Error {}

export function obterModalidade(modalidade: Modalidade): ConfigModalidade {
  const config = MODALIDADES[modalidade];
  if (!config) {
    throw new ErroModalidade('Modalidade de crédito desconhecida.');
  }
  return config;
}

/** Valida valor e prazo contra os limites da modalidade. Lança ErroModalidade se fora da faixa. */
export function validarLimitesModalidade(
  modalidade: Modalidade,
  valorCentavos: number,
  parcelas: number,
): ConfigModalidade {
  const config = obterModalidade(modalidade);
  if (valorCentavos < config.valorMinimoCentavos || valorCentavos > config.valorMaximoCentavos) {
    throw new ErroModalidade(
      `Valor fora da faixa permitida para ${config.nome}: de ${config.valorMinimoCentavos / 100} a ${config.valorMaximoCentavos / 100} reais.`,
    );
  }
  if (parcelas < config.prazoMinimo || parcelas > config.prazoMaximo) {
    throw new ErroModalidade(
      `Prazo fora da faixa permitida para ${config.nome}: de ${config.prazoMinimo} a ${config.prazoMaximo} parcelas.`,
    );
  }
  return config;
}
