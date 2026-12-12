import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Papeis } from '../../common/decorators';
import { Papel } from '../../common/tipos';
import { UsuariosService } from './usuarios.service';

@ApiTags('Analistas')
@ApiBearerAuth()
@Controller('analistas')
export class AnalistasController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @Papeis(Papel.ANALISTA, Papel.ADMIN)
  @ApiOperation({ summary: 'Lista analistas ativos (para atribuição de responsável)' })
  async listarAtivos() {
    const analistas = await this.usuarios.listarAnalistas(true);
    return analistas.map((analista) => ({ id: analista.id, nome: analista.nome }));
  }
}
