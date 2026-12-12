import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SolicitacoesService } from './solicitacoes.service';

/** Cancela, de hora em hora, as propostas aprovadas que venceram sem aceite. */
@Injectable()
export class ExpiracaoJob {
  private readonly logger = new Logger(ExpiracaoJob.name);

  constructor(private readonly solicitacoes: SolicitacoesService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async executar(): Promise<number> {
    const canceladas = await this.solicitacoes.expirarVencidas();
    if (canceladas > 0) {
      this.logger.log(`${canceladas} proposta(s) expirada(s) cancelada(s).`);
    }
    return canceladas;
  }
}
