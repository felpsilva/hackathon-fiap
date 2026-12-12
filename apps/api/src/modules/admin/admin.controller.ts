import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Papeis } from '../../common/decorators';
import { IdValido } from '../../common/id-valido.pipe';
import { Papel } from '../../common/tipos';
import { UsuarioDocument } from '../usuarios/usuario.schema';
import { UsuariosService } from '../usuarios/usuarios.service';
import { NovoAnalistaDto, SituacaoAnalistaDto } from './admin.dto';

const apresentar = (analista: UsuarioDocument) => ({
  id: analista.id,
  nome: analista.nome,
  email: analista.email,
  ativo: analista.ativo,
  criadoEm: analista.criadoEm,
});

@ApiTags('Administração')
@ApiBearerAuth()
@Papeis(Papel.ADMIN)
@Controller('admin/analistas')
export class AdminController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @ApiOperation({ summary: 'Lista todos os analistas, ativos e inativos' })
  async listar() {
    return (await this.usuarios.listarAnalistas()).map(apresentar);
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra um analista de crédito' })
  @ApiResponse({ status: 409, description: 'E-mail já cadastrado' })
  async criar(@Body() dto: NovoAnalistaDto) {
    return apresentar(await this.usuarios.criarFuncionario(dto, Papel.ANALISTA));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Ativa ou desativa um analista' })
  async definirSituacao(@Param('id', IdValido) id: string, @Body() dto: SituacaoAnalistaDto) {
    return apresentar(await this.usuarios.definirAtivo(id, dto.ativo));
  }
}
