import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Papel } from '../../common/tipos';

@Schema({ collection: 'usuarios', timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' } })
export class Usuario {
  @Prop({ required: true, trim: true })
  nome: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  senhaHash: string;

  @Prop({ required: true, enum: Object.values(Papel), default: Papel.CLIENTE })
  papel: Papel;

  /** CPF cifrado com AES-256-GCM. Analistas e administradores não têm CPF cadastrado. */
  @Prop()
  cpfCifrado?: string;

  /** HMAC do CPF normalizado; garante unicidade sem guardar o valor em claro. */
  @Prop({ index: { unique: true, sparse: true } })
  cpfHash?: string;

  @Prop({ default: true })
  ativo: boolean;

  criadoEm: Date;
  atualizadoEm: Date;
}

export type UsuarioDocument = HydratedDocument<Usuario>;
export const UsuarioSchema = SchemaFactory.createForClass(Usuario);
