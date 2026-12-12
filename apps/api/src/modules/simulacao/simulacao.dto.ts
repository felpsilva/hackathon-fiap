import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { Modalidade } from '../../domain/modalidades';

export class SimulacaoDto {
  @ApiProperty({ enum: Modalidade, example: Modalidade.EMPRESTIMO_PESSOAL })
  @IsEnum(Modalidade, { message: 'Modalidade inválida.' })
  modalidade: Modalidade;

  @ApiProperty({ example: 1000000, description: 'Valor desejado em centavos (1000000 = R$ 10.000,00)' })
  @IsInt({ message: 'O valor deve ser informado em centavos, como número inteiro.' })
  @Min(1)
  @Max(1_000_000_000)
  valorCentavos: number;

  @ApiProperty({ example: 12, description: 'Número de parcelas' })
  @IsInt()
  @Min(1)
  @Max(420)
  parcelas: number;

  @ApiPropertyOptional({ example: 500000, description: 'Renda mensal em centavos, para calcular o comprometimento' })
  @IsOptional()
  @IsInt({ message: 'A renda deve ser informada em centavos, como número inteiro.' })
  @Min(1)
  @Max(1_000_000_000)
  rendaMensalCentavos?: number;
}
