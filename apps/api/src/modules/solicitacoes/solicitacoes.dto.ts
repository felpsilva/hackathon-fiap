import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { StatusSolicitacao } from '../../domain/maquina-estados';
import { Modalidade } from '../../domain/modalidades';
import { NivelRisco } from './solicitacao.schema';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const booleano = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

export class NovaSolicitacaoDto {
  @ApiProperty({ enum: Modalidade, example: Modalidade.EMPRESTIMO_PESSOAL })
  @IsEnum(Modalidade, { message: 'Modalidade inválida.' })
  modalidade: Modalidade;

  @ApiProperty({ example: 1000000, description: 'Valor solicitado em centavos' })
  @IsInt({ message: 'O valor deve ser informado em centavos, como número inteiro.' })
  @Min(1)
  @Max(1_000_000_000)
  valorCentavos: number;

  @ApiProperty({ example: 12, description: 'Prazo em parcelas' })
  @IsInt()
  @Min(1)
  @Max(420)
  parcelas: number;

  @ApiProperty({ example: 'Reforma da casa' })
  @Transform(aparar)
  @IsString()
  @MinLength(3, { message: 'Descreva a finalidade do crédito.' })
  @MaxLength(300)
  finalidade: string;

  @ApiProperty({ example: 500000, description: 'Renda mensal em centavos' })
  @IsInt({ message: 'A renda deve ser informada em centavos, como número inteiro.' })
  @Min(1)
  @Max(1_000_000_000)
  rendaMensalCentavos: number;
}

export class ObservacaoObrigatoriaDto {
  @ApiProperty({ example: 'Motivo ou descrição', description: 'Fica registrado no histórico da solicitação' })
  @Transform(aparar)
  @IsString()
  @IsNotEmpty({ message: 'A observação é obrigatória.' })
  @MaxLength(1000)
  observacao: string;
}

export class ObservacaoOpcionalDto {
  @ApiPropertyOptional({ example: 'Documentos conferidos' })
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(1000)
  observacao?: string;
}

export class RiscoDto {
  @ApiProperty({ enum: NivelRisco, example: NivelRisco.MEDIO })
  @IsEnum(NivelRisco, { message: 'Nível de risco inválido: use BAIXO, MEDIO ou ALTO.' })
  nivelRisco: NivelRisco;
}

export class ResponsavelDto {
  @ApiProperty({ example: '665f1c2e8b3e4a0012345678', description: 'Id de um analista ativo' })
  @IsMongoId({ message: 'Analista inválido.' })
  analistaId: string;
}

export class PropostaDto {
  @ApiProperty({ example: 800000, description: 'Valor aprovado em centavos' })
  @IsInt({ message: 'O valor deve ser informado em centavos, como número inteiro.' })
  @Min(1)
  @Max(1_000_000_000)
  valorCentavos: number;

  @ApiProperty({ example: 249, description: 'Taxa de juros em pontos-base ao mês (249 = 2,49% a.m.)' })
  @IsInt({ message: 'A taxa deve ser informada em pontos-base, como número inteiro.' })
  @Min(0)
  @Max(2000)
  taxaMensalBps: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  @Max(420)
  parcelas: number;

  @ApiPropertyOptional({ example: 'Aprovado com valor reduzido' })
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @MaxLength(1000)
  observacao?: string;
}

export class NovoComentarioDto {
  @ApiProperty({ example: 'Enviei o comprovante atualizado.' })
  @Transform(aparar)
  @IsString()
  @IsNotEmpty({ message: 'Escreva o comentário.' })
  @MaxLength(2000)
  texto: string;

  @ApiPropertyOptional({ example: false, description: 'Anotação interna, invisível ao cliente (só analistas)' })
  @IsOptional()
  @IsBoolean()
  interno?: boolean;
}

export class FiltroSolicitacoesDto {
  @ApiPropertyOptional({ enum: Modalidade })
  @IsOptional()
  @IsEnum(Modalidade)
  modalidade?: Modalidade;

  @ApiPropertyOptional({ enum: StatusSolicitacao })
  @IsOptional()
  @IsEnum(StatusSolicitacao)
  status?: StatusSolicitacao;

  @ApiPropertyOptional({ enum: NivelRisco })
  @IsOptional()
  @IsEnum(NivelRisco)
  risco?: NivelRisco;

  @ApiPropertyOptional({ description: 'Valor mínimo solicitado, em centavos' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  valorMin?: number;

  @ApiPropertyOptional({ description: 'Valor máximo solicitado, em centavos' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  valorMax?: number;

  @ApiPropertyOptional({ description: 'Data inicial de criação (AAAA-MM-DD)' })
  @IsOptional()
  @IsDateString()
  dataInicio?: string;

  @ApiPropertyOptional({ description: 'Data final de criação (AAAA-MM-DD), inclusive' })
  @IsOptional()
  @IsDateString()
  dataFim?: string;

  @ApiPropertyOptional({ description: 'Id do analista responsável' })
  @IsOptional()
  @IsMongoId()
  responsavelId?: string;

  @ApiPropertyOptional({ description: 'true: só solicitações acima de 30% de comprometimento de renda' })
  @IsOptional()
  @Transform(booleano)
  @IsBoolean()
  acimaDoLimite?: boolean;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite?: number;
}
