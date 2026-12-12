import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { Ator } from '../../domain/maquina-estados';

export enum TipoComentario {
  COMENTARIO = 'COMENTARIO',
  /** Pedido de documentação complementar feito pelo analista. */
  PENDENCIA = 'PENDENCIA',
  /** Resposta do cliente a uma pendência. */
  RESPOSTA = 'RESPOSTA',
  /** Registro automático de uma ação do analista (risco, responsável). */
  EVENTO = 'EVENTO',
}

@Schema({ collection: 'comentarios', timestamps: { createdAt: 'criadoEm', updatedAt: false } })
export class Comentario {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Solicitacao', required: true, index: true })
  solicitacaoId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Usuario', required: true })
  autorId: Types.ObjectId;

  @Prop({ required: true })
  autorNome: string;

  @Prop({ type: String, required: true, enum: Object.values(Ator) })
  papelAutor: Ator;

  @Prop({ type: String, required: true, enum: Object.values(TipoComentario), default: TipoComentario.COMENTARIO })
  tipo: TipoComentario;

  @Prop({ required: true, trim: true })
  texto: string;

  /** Anotação interna da análise: o cliente não vê. */
  @Prop({ default: false })
  interno: boolean;

  criadoEm: Date;
}

export type ComentarioDocument = HydratedDocument<Comentario>;
export const ComentarioSchema = SchemaFactory.createForClass(Comentario);
