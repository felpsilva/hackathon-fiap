import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Papeis, UsuarioAtual } from '../../common/decorators';
import { IdValido } from '../../common/id-valido.pipe';
import { Papel, UsuarioAutenticado } from '../../common/tipos';
import { SolicitacoesApresentador } from './solicitacoes.apresentador';
import {
  FiltroSolicitacoesDto,
  NovaSolicitacaoDto,
  NovoComentarioDto,
  ObservacaoObrigatoriaDto,
  ObservacaoOpcionalDto,
  PropostaDto,
  ResponsavelDto,
  RiscoDto,
} from './solicitacoes.dto';
import { SolicitacoesService } from './solicitacoes.service';

@ApiTags('Solicitações')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Não autenticado' })
@ApiResponse({ status: 403, description: 'Perfil sem permissão' })
@Controller('solicitacoes')
export class SolicitacoesController {
  constructor(
    private readonly solicitacoes: SolicitacoesService,
    private readonly apresentador: SolicitacoesApresentador,
  ) {}

  private async detalhe(id: string, usuario: UsuarioAutenticado) {
    return this.apresentador.solicitacao(await this.solicitacoes.obter(id, usuario), usuario, true);
  }

  // ------------------------------------------------------------------ cliente

  @Post()
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: registra uma solicitação de crédito' })
  @ApiResponse({ status: 201, description: 'Solicitação criada no status SOLICITADA' })
  @ApiResponse({ status: 400, description: 'Dados inválidos ou fora dos limites da modalidade' })
  async criar(@UsuarioAtual() usuario: UsuarioAutenticado, @Body() dto: NovaSolicitacaoDto) {
    const criada = await this.solicitacoes.criar(usuario, dto);
    return this.detalhe(criada.id, usuario);
  }

  @Get('minhas')
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: lista as próprias solicitações (histórico de pedidos)' })
  async minhas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    const docs = await this.solicitacoes.listarDoCliente(usuario);
    return docs.map((doc) => this.apresentador.solicitacao(doc, usuario, false));
  }

  @Post(':id/responder-pendencia')
  @HttpCode(200)
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: responde à pendência de documentação e devolve para análise' })
  async responderPendencia(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoObrigatoriaDto,
  ) {
    await this.solicitacoes.responderPendencia(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  @Post(':id/aceitar')
  @HttpCode(200)
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: aceita a proposta aprovada (contratação)' })
  @ApiResponse({ status: 409, description: 'Não há proposta válida: status diferente de APROVADA ou proposta expirada' })
  async aceitar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoOpcionalDto,
  ) {
    await this.solicitacoes.aceitarProposta(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  @Post(':id/recusar')
  @HttpCode(200)
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: recusa a proposta aprovada (motivo obrigatório)' })
  async recusar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoObrigatoriaDto,
  ) {
    await this.solicitacoes.recusarProposta(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @Papeis(Papel.CLIENTE)
  @ApiOperation({ summary: 'Cliente: cancela a solicitação antes da contratação (motivo obrigatório)' })
  async cancelar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoObrigatoriaDto,
  ) {
    await this.solicitacoes.cancelar(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  // ----------------------------------------------------------------- analista

  @Get()
  @Papeis(Papel.ANALISTA, Papel.ADMIN)
  @ApiOperation({ summary: 'Analista: lista todas as solicitações com filtros e paginação' })
  async listar(@UsuarioAtual() usuario: UsuarioAutenticado, @Query() filtro: FiltroSolicitacoesDto) {
    const pagina = await this.solicitacoes.listar(filtro);
    return { ...pagina, itens: pagina.itens.map((doc) => this.apresentador.solicitacao(doc, usuario, false)) };
  }

  @Post(':id/iniciar-analise')
  @HttpCode(200)
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: move de SOLICITADA para EM_ANALISE e assume como responsável' })
  async iniciarAnalise(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoOpcionalDto,
  ) {
    await this.solicitacoes.iniciarAnalise(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  @Patch(':id/risco')
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: classifica o nível de risco (baixo, médio ou alto)' })
  async classificarRisco(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: RiscoDto,
  ) {
    await this.solicitacoes.classificarRisco(id, usuario, dto.nivelRisco);
    return this.detalhe(id, usuario);
  }

  @Patch(':id/responsavel')
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: atribui o analista responsável' })
  async atribuirResponsavel(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ResponsavelDto,
  ) {
    await this.solicitacoes.atribuirResponsavel(id, usuario, dto.analistaId);
    return this.detalhe(id, usuario);
  }

  @Post(':id/solicitar-documentos')
  @HttpCode(200)
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: pede documentação complementar (status PENDENTE_DOCUMENTACAO)' })
  async solicitarDocumentos(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoObrigatoriaDto,
  ) {
    await this.solicitacoes.solicitarDocumentos(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  @Post(':id/aprovar')
  @HttpCode(200)
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: aprova registrando a proposta (valor, taxa e parcelas), válida por 7 dias' })
  @ApiResponse({ status: 400, description: 'Risco ainda não classificado ou proposta inválida' })
  async aprovar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: PropostaDto,
  ) {
    await this.solicitacoes.aprovar(id, usuario, dto);
    return this.detalhe(id, usuario);
  }

  @Post(':id/reprovar')
  @HttpCode(200)
  @Papeis(Papel.ANALISTA)
  @ApiOperation({ summary: 'Analista: reprova registrando o motivo (obrigatório)' })
  async reprovar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: ObservacaoObrigatoriaDto,
  ) {
    await this.solicitacoes.reprovar(id, usuario, dto.observacao);
    return this.detalhe(id, usuario);
  }

  // -------------------------------------------------------------------- ambos

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe da solicitação com histórico (cliente só acessa as próprias)' })
  @ApiResponse({ status: 404, description: 'Inexistente ou pertencente a outro cliente' })
  obter(@Param('id', IdValido) id: string, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.detalhe(id, usuario);
  }

  @Get(':id/historico')
  @ApiOperation({ summary: 'Histórico imutável de mudanças de status' })
  async historico(@Param('id', IdValido) id: string, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.apresentador.historico(await this.solicitacoes.obter(id, usuario));
  }

  @Get(':id/comentarios')
  @ApiOperation({ summary: 'Comentários da solicitação (o cliente não recebe anotações internas)' })
  async listarComentarios(@Param('id', IdValido) id: string, @UsuarioAtual() usuario: UsuarioAutenticado) {
    const comentarios = await this.solicitacoes.listarComentarios(id, usuario);
    return comentarios.map((comentario) => this.apresentador.comentario(comentario));
  }

  @Post(':id/comentarios')
  @Papeis(Papel.CLIENTE, Papel.ANALISTA)
  @ApiOperation({ summary: 'Adiciona um comentário' })
  async comentar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: NovoComentarioDto,
  ) {
    return this.apresentador.comentario(await this.solicitacoes.comentar(id, usuario, dto));
  }
}
