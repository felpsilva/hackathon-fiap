import { Module } from '@nestjs/common';
import { SolicitacoesModule } from '../solicitacoes/solicitacoes.module';
import { DocumentosController } from './documentos.controller';
import { DocumentosService } from './documentos.service';

@Module({
  imports: [SolicitacoesModule],
  controllers: [DocumentosController],
  providers: [DocumentosService],
})
export class DocumentosModule {}
