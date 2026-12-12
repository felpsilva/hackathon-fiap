import { BadRequestException, Injectable } from '@nestjs/common';
import { calcularComprometimento, LIMITE_COMPROMETIMENTO_BPS } from '../../domain/comprometimento-renda';
import { ErroModalidade, MODALIDADES, validarLimitesModalidade } from '../../domain/modalidades';
import { simularPrice } from '../../domain/price';
import { SimulacaoDto } from './simulacao.dto';

@Injectable()
export class SimulacaoService {
  listarModalidades() {
    return Object.values(MODALIDADES);
  }

  simular(dto: SimulacaoDto) {
    let config;
    try {
      config = validarLimitesModalidade(dto.modalidade, dto.valorCentavos, dto.parcelas);
    } catch (erro) {
      if (erro instanceof ErroModalidade) {
        throw new BadRequestException(erro.message);
      }
      throw erro;
    }
    const simulacao = simularPrice(dto.valorCentavos, config.taxaMensalBps, dto.parcelas);
    const comprometimento = dto.rendaMensalCentavos
      ? calcularComprometimento(simulacao.parcelaCentavos, dto.rendaMensalCentavos)
      : null;
    return {
      modalidade: config.modalidade,
      modalidadeNome: config.nome,
      ...simulacao,
      comprometimentoBps: comprometimento?.comprometimentoBps ?? null,
      acimaDoLimiteRenda: comprometimento?.acimaDoLimite ?? null,
      limiteComprometimentoBps: LIMITE_COMPROMETIMENTO_BPS,
    };
  }
}
