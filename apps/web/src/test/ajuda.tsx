import type { Solicitacao, Usuario } from '@/lib/tipos';

interface Resposta {
  status?: number;
  corpo?: unknown;
}
type Rota = Resposta | ((corpo: unknown, caminho: string) => Resposta);

export interface Chamada {
  metodo: string;
  caminho: string;
  corpo: unknown;
}

/**
 * Substitui o fetch global por um roteador em memória. As chaves são
 * "MÉTODO /caminho" (sem o prefixo /api); a query string é ignorada quando não
 * há chave exata.
 */
export function simularApi(rotas: Record<string, Rota>): Chamada[] {
  const chamadas: Chamada[] = [];
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET';
    const caminho = String(url).replace(/^\/api/, '');
    let corpo: unknown;
    if (init?.body instanceof FormData) {
      corpo = init.body;
    } else if (typeof init?.body === 'string') {
      corpo = JSON.parse(init.body);
    }
    chamadas.push({ metodo, caminho, corpo });
    const rota = rotas[`${metodo} ${caminho}`] ?? rotas[`${metodo} ${caminho.split('?')[0]}`];
    const resposta: Resposta = !rota
      ? { status: 404, corpo: { message: `Rota não simulada: ${metodo} ${caminho}` } }
      : typeof rota === 'function'
        ? rota(corpo, caminho)
        : rota;
    const status = resposta.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (resposta.corpo === undefined) {
          throw new Error('sem corpo');
        }
        return resposta.corpo;
      },
    } as Response;
  }) as unknown as typeof fetch;
  return chamadas;
}

export const CLIENTE: Usuario = { id: 'c1', nome: 'Carla Cliente', email: 'carla@teste.com', papel: 'CLIENTE', cpf: '529.982.247-25' };
export const ANALISTA: Usuario = { id: 'a1', nome: 'Ana Analista', email: 'ana@teste.com', papel: 'ANALISTA', cpf: null };
export const ADMIN: Usuario = { id: 'adm', nome: 'Alex Admin', email: 'admin@teste.com', papel: 'ADMIN', cpf: null };

export const MODALIDADES = [
  {
    modalidade: 'EMPRESTIMO_PESSOAL',
    nome: 'Empréstimo pessoal',
    descricao: 'Crédito sem garantia para uso livre.',
    taxaMensalBps: 399,
    valorMinimoCentavos: 50_000,
    valorMaximoCentavos: 5_000_000,
    prazoMinimo: 3,
    prazoMaximo: 48,
  },
  {
    modalidade: 'CONSIGNADO',
    nome: 'Crédito consignado',
    descricao: 'Parcelas descontadas em folha.',
    taxaMensalBps: 179,
    valorMinimoCentavos: 100_000,
    valorMaximoCentavos: 15_000_000,
    prazoMinimo: 6,
    prazoMaximo: 96,
  },
];

export const SIMULACAO = {
  modalidade: 'EMPRESTIMO_PESSOAL',
  modalidadeNome: 'Empréstimo pessoal',
  valorCentavos: 1_000_000,
  parcelas: 12,
  taxaMensalBps: 399,
  parcelaCentavos: 106_520,
  custoTotalCentavos: 1_278_240,
  jurosTotalCentavos: 278_240,
  comprometimentoBps: null,
  acimaDoLimiteRenda: null,
  limiteComprometimentoBps: 3000,
};

export function solicitacao(extra: Partial<Solicitacao> = {}): Solicitacao {
  return {
    id: 's1',
    modalidade: 'EMPRESTIMO_PESSOAL',
    modalidadeNome: 'Empréstimo pessoal',
    valorSolicitadoCentavos: 1_000_000,
    prazoParcelas: 12,
    finalidade: 'Reforma da casa',
    rendaMensalCentavos: 500_000,
    rendaMensalFaixa: 'De R$ 2 mil a R$ 5 mil',
    taxaReferenciaBps: 399,
    parcelaEstimadaCentavos: 106_520,
    custoTotalEstimadoCentavos: 1_278_240,
    comprometimentoBps: 2130,
    acimaDoLimiteRenda: false,
    nivelRisco: null,
    status: 'SOLICITADA',
    statusRotulo: 'Solicitada',
    estadoFinal: false,
    proximosStatus: [],
    cliente: { id: 'c1', nome: 'Carla Cliente', cpf: '***.982.247-**' },
    analistaResponsavel: null,
    proposta: null,
    motivoReprovacao: null,
    decididaEm: null,
    contratadaEm: null,
    criadoEm: '2026-12-01T13:00:00.000Z',
    atualizadoEm: '2026-12-01T13:00:00.000Z',
    historico: [
      {
        statusAnterior: null,
        statusAnteriorRotulo: null,
        novoStatus: 'SOLICITADA',
        novoStatusRotulo: 'Solicitada',
        dataHora: '2026-12-01T13:00:00.000Z',
        usuarioId: 'c1',
        usuarioNome: 'Carla Cliente',
        ator: 'CLIENTE',
        observacao: 'Solicitação registrada.',
      },
    ],
    ...extra,
  };
}

export const PROPOSTA = {
  valorCentavos: 800_000,
  taxaMensalBps: 250,
  parcelas: 10,
  parcelaCentavos: 91_407,
  custoTotalCentavos: 914_070,
  comprometimentoBps: 1828,
  acimaDoLimiteRenda: false,
  aprovadaEm: '2026-12-02T13:00:00.000Z',
  expiraEm: '2026-12-09T13:00:00.000Z',
};

export const arquivo = (nome = 'doc.pdf', tamanho = 10) => new File([new Uint8Array(tamanho)], nome, { type: 'application/pdf' });
