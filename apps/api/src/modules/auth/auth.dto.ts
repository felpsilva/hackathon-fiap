import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CadastroDto {
  @ApiProperty({ example: 'Maria Silva' })
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  nome: string;

  @ApiProperty({ example: '529.982.247-25', description: 'CPF com ou sem pontuação' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(14)
  cpf: string;

  @ApiProperty({ example: 'maria@exemplo.com' })
  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(160)
  email: string;

  @ApiProperty({ example: 'Senha1234', description: 'Mínimo de 8 caracteres, com letra e número' })
  @IsString()
  @MinLength(8, { message: 'A senha deve ter pelo menos 8 caracteres.' })
  @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'A senha deve conter letras e números.' })
  senha: string;
}

export class LoginDto {
  @ApiProperty({ example: 'maria@exemplo.com' })
  @IsEmail({}, { message: 'E-mail inválido.' })
  email: string;

  @ApiProperty({ example: 'Senha1234' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  senha: string;
}
