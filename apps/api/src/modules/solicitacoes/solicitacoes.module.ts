import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Comentario, ComentarioSchema } from './comentario.schema';
import { ExpiracaoJob } from './expiracao.job';
import { Solicitacao, SolicitacaoSchema } from './solicitacao.schema';
import { SolicitacoesApresentador } from './solicitacoes.apresentador';
import { SolicitacoesController } from './solicitacoes.controller';
import { SolicitacoesService } from './solicitacoes.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Solicitacao.name, schema: SolicitacaoSchema },
      { name: Comentario.name, schema: ComentarioSchema },
    ]),
  ],
  controllers: [SolicitacoesController],
  providers: [SolicitacoesService, SolicitacoesApresentador, ExpiracaoJob],
  exports: [SolicitacoesService, MongooseModule],
})
export class SolicitacoesModule {}
