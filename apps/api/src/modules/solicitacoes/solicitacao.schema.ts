import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { Ator, StatusSolicitacao } from '../../domain/maquina-estados';
import { Modalidade } from '../../domain/modalidades';
import { protegerHistorico } from './historico-imutavel';

export enum NivelRisco {
  BAIXO = 'BAIXO',
  MEDIO = 'MEDIO',
  ALTO = 'ALTO',
}

/** Valores monetários: sempre inteiros em centavos. */
const centavos = { type: Number, validate: { validator: Number.isInteger, message: 'Use centavos inteiros.' } };

@Schema({ _id: false })
export class EntradaHistorico {
  @Prop({ type: String, enum: [...Object.values(StatusSolicitacao), null], default: null })
  statusAnterior: StatusSolicitacao | null;

  @Prop({ type: String, required: true, enum: Object.values(StatusSolicitacao) })
  novoStatus: StatusSolicitacao;

  @Prop({ required: true })
  dataHora: Date;

  /** Nulo quando a mudança foi feita pelo sistema (expiração de proposta). */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Usuario', default: null })
  usuarioId: Types.ObjectId | null;

  @Prop({ required: true })
  usuarioNome: string;

  @Prop({ type: String, required: true, enum: Object.values(Ator) })
  ator: Ator;

  @Prop({ type: String, default: null })
  observacao: string | null;
}
const EntradaHistoricoSchema = SchemaFactory.createForClass(EntradaHistorico);

@Schema({ _id: false })
export class Proposta {
  @Prop({ ...centavos, required: true })
  valorCentavos: number;

  /** Taxa de juros em pontos-base ao mês. */
  @Prop({ ...centavos, required: true })
  taxaMensalBps: number;

  @Prop({ ...centavos, required: true })
  parcelas: number;

  @Prop({ ...centavos, required: true })
  parcelaCentavos: number;

  @Prop({ ...centavos, required: true })
  custoTotalCentavos: number;

  @Prop({ ...centavos, required: true })
  comprometimentoBps: number;

  @Prop({ required: true })
  acimaDoLimiteRenda: boolean;

  @Prop({ required: true })
  aprovadaEm: Date;

  /** Depois desta data a proposta não aceita é cancelada automaticamente. */
  @Prop({ required: true })
  expiraEm: Date;
}
const PropostaSchema = SchemaFactory.createForClass(Proposta);

@Schema({ collection: 'solicitacoes', timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' } })
export class Solicitacao {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Usuario', required: true, index: true })
  clienteId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: Object.values(Modalidade), index: true })
  modalidade: Modalidade;

  @Prop({ ...centavos, required: true })
  valorSolicitadoCentavos: number;

  @Prop({ ...centavos, required: true })
  prazoParcelas: number;

  @Prop({ required: true, trim: true })
  finalidade: string;

  @Prop({ ...centavos, required: true })
  rendaMensalCentavos: number;

  @Prop({ ...centavos, required: true })
  taxaReferenciaBps: number;

  @Prop({ ...centavos, required: true })
  parcelaEstimadaCentavos: number;

  @Prop({ ...centavos, required: true })
  custoTotalEstimadoCentavos: number;

  @Prop({ ...centavos, required: true })
  comprometimentoBps: number;

  /** Parcela estimada acima de 30% da renda: sinaliza para o analista, não bloqueia. */
  @Prop({ required: true, index: true })
  acimaDoLimiteRenda: boolean;

  @Prop({ type: String, enum: [...Object.values(NivelRisco), null], default: null, index: true })
  nivelRisco: NivelRisco | null;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Usuario', default: null })
  analistaResponsavelId: Types.ObjectId | null;

  @Prop({ type: String, required: true, enum: Object.values(StatusSolicitacao), index: true })
  status: StatusSolicitacao;

  @Prop({ type: PropostaSchema, default: null })
  proposta: Proposta | null;

  @Prop({ type: String, default: null })
  motivoReprovacao: string | null;

  /** Momento da aprovação ou reprovação; base do tempo médio de análise. */
  @Prop({ type: Date, default: null })
  decididaEm: Date | null;

  @Prop({ type: Date, default: null })
  contratadaEm: Date | null;

  /** Somente-inclusão: ver historico-imutavel.ts. */
  @Prop({ type: [EntradaHistoricoSchema], default: [] })
  historico: EntradaHistorico[];

  criadoEm: Date;
  atualizadoEm: Date;
}

export type SolicitacaoDocument = HydratedDocument<Solicitacao>;
export const SolicitacaoSchema = SchemaFactory.createForClass(Solicitacao);
SolicitacaoSchema.index({ status: 1, 'proposta.expiraEm': 1 });
SolicitacaoSchema.index({ criadoEm: -1 });
protegerHistorico(SolicitacaoSchema);
