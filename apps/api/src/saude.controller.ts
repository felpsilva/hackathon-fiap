import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';
import { Publico } from './common/decorators';

@ApiTags('Saúde')
@Controller('saude')
export class SaudeController {
  constructor(@InjectConnection() private readonly conexao: Connection) {}

  @Get()
  @Publico()
  @ApiOperation({ summary: 'Verificação de saúde usada pela hospedagem' })
  verificar() {
    return { status: 'ok', banco: this.conexao.readyState === 1 ? 'conectado' : 'indisponivel' };
  }
}
