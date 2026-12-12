import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Publico } from '../../common/decorators';
import { SimulacaoDto } from './simulacao.dto';
import { SimulacaoService } from './simulacao.service';

@ApiTags('Simulação')
@Controller()
export class SimulacaoController {
  constructor(private readonly simulacao: SimulacaoService) {}

  @Get('modalidades')
  @Publico()
  @ApiOperation({ summary: 'Modalidades de crédito com taxa de referência e limites' })
  listarModalidades() {
    return this.simulacao.listarModalidades();
  }

  @Post('simulacoes')
  @Publico()
  @HttpCode(200)
  @ApiOperation({ summary: 'Simula parcela fixa (Tabela Price) e custo total, sem registrar solicitação' })
  @ApiResponse({ status: 200, description: 'Parcela, custo total, juros e comprometimento de renda' })
  @ApiResponse({ status: 400, description: 'Valor ou prazo fora dos limites da modalidade' })
  simular(@Body() dto: SimulacaoDto) {
    return this.simulacao.simular(dto);
  }
}
