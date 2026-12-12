import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class NovoAnalistaDto {
  @ApiProperty({ example: 'Ana Analista' })
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  nome: string;

  @ApiProperty({ example: 'ana@aprovaai.com' })
  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(160)
  email: string;

  @ApiProperty({ example: 'Senha1234' })
  @IsString()
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'A senha deve conter letras e números.' })
  senha: string;
}

export class SituacaoAnalistaDto {
  @ApiProperty({ example: false, description: 'false desativa o acesso do analista' })
  @IsBoolean()
  ativo: boolean;
}
