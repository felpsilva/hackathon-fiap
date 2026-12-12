export type Papel = 'CLIENTE' | 'ANALISTA' | 'ADMIN';

export type Status =
  | 'SOLICITADA'
  | 'EM_ANALISE'
  | 'PENDENTE_DOCUMENTACAO'
  | 'APROVADA'
  | 'REPROVADA'
  | 'CONTRATADA'
  | 'CANCELADA';

export type NivelRisco = 'BAIXO' | 'MEDIO' | 'ALTO';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  cpf: string | null;
}

export interface Modalidade {
  modalidade: string;
  nome: string;
  descricao: string;
  taxaMensalBps: number;
  valorMinimoCentavos: number;
  valorMaximoCentavos: number;
  prazoMinimo: number;
  prazoMaximo: number;
}

export interface Simulacao {
  modalidade: string;
  modalidadeNome: string;
  valorCentavos: number;
  parcelas: number;
  taxaMensalBps: number;
  parcelaCentavos: number;
  custoTotalCentavos: number;
  jurosTotalCentavos: number;
  comprometimentoBps: number | null;
  acimaDoLimiteRenda: boolean | null;
  limiteComprometimentoBps: number;
}

export interface Proposta {
  valorCentavos: number;
  taxaMensalBps: number;
  parcelas: number;
  parcelaCentavos: number;
  custoTotalCentavos: number;
  comprometimentoBps: number;
  acimaDoLimiteRenda: boolean;
  aprovadaEm: string;
  expiraEm: string;
}

export interface EntradaHistorico {
  statusAnterior: Status | null;
  statusAnteriorRotulo: string | null;
  novoStatus: Status;
  novoStatusRotulo: string;
  dataHora: string;
  usuarioId: string | null;
  usuarioNome: string;
  ator: 'CLIENTE' | 'ANALISTA' | 'SISTEMA';
  observacao: string | null;
}

export interface Solicitacao {
  id: string;
  modalidade: string;
  modalidadeNome: string;
  valorSolicitadoCentavos: number;
  prazoParcelas: number;
  finalidade: string;
  /** Nulo quando quem consulta não precisa do valor exato (LGPD). */
  rendaMensalCentavos: number | null;
  rendaMensalFaixa: string;
  taxaReferenciaBps: number;
  parcelaEstimadaCentavos: number;
  custoTotalEstimadoCentavos: number;
  comprometimentoBps: number;
  acimaDoLimiteRenda: boolean;
  nivelRisco?: NivelRisco | null;
  status: Status;
  statusRotulo: string;
  estadoFinal: boolean;
  proximosStatus: Status[];
  cliente: { id: string | null; nome: string | null; cpf: string | null };
  analistaResponsavel: { id: string | null; nome: string | null } | null;
  proposta: Proposta | null;
  motivoReprovacao: string | null;
  decididaEm: string | null;
  contratadaEm: string | null;
  criadoEm: string;
  atualizadoEm: string;
  historico?: EntradaHistorico[];
}

export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
  limite: number;
}

export interface Comentario {
  id: string;
  autorId: string;
  autorNome: string;
  papelAutor: 'CLIENTE' | 'ANALISTA' | 'SISTEMA';
  tipo: 'COMENTARIO' | 'PENDENCIA' | 'RESPOSTA' | 'EVENTO';
  texto: string;
  interno: boolean;
  criadoEm: string;
}

export type TipoDocumento = 'IDENTIDADE' | 'COMPROVANTE_RENDA' | 'COMPLEMENTAR';

export interface Documento {
  id: string;
  nome: string;
  tipo: TipoDocumento;
  contentType: string;
  tamanhoBytes: number;
  enviadoPorNome: string;
  enviadoEm: string;
}

export interface Analista {
  id: string;
  nome: string;
  email?: string;
  ativo?: boolean;
  criadoEm?: string;
}

export interface Indicadores {
  totalSolicitacoes: number;
  volumeSolicitadoCentavos: number;
  solicitacoesAprovadas: number;
  volumeAprovadoCentavos: number;
  solicitacoesReprovadas: number;
  solicitacoesContratadas: number;
  volumeContratadoCentavos: number;
  taxaAprovacaoBps: number | null;
  tempoMedioAnaliseMinutos: number | null;
  acimaDoLimiteRenda: number;
  porModalidade: { modalidade: string; nome: string; quantidade: number; volumeSolicitadoCentavos: number; aprovadas: number }[];
  porStatus: { status: Status; rotulo: string; quantidade: number }[];
  porRisco: { nivelRisco: NivelRisco | null; quantidade: number }[];
}
