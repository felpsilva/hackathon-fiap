import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';
import { Papeis } from '../../common/decorators';
import { Papel } from '../../common/tipos';
import { DashboardService } from './dashboard.service';

export class PeriodoDto {
  @ApiPropertyOptional({ description: 'Data inicial de criação (AAAA-MM-DD)' })
  @IsOptional()
  @IsDateString()
  dataInicio?: string;

  @ApiPropertyOptional({ description: 'Data final de criação (AAAA-MM-DD), inclusive' })
  @IsOptional()
  @IsDateString()
  dataFim?: string;
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @Papeis(Papel.ANALISTA, Papel.ADMIN)
  @ApiOperation({
    summary: 'Indicadores: volume solicitado e aprovado, taxa de aprovação, tempo médio de análise e distribuições',
  })
  indicadores(@Query() periodo: PeriodoDto) {
    return this.dashboard.indicadores(periodo);
  }
}
