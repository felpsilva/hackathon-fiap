import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { intervaloDeDatas } from '../../common/periodo';
import { Papel, UsuarioAutenticado } from '../../common/tipos';
import { calcularComprometimento } from '../../domain/comprometimento-renda';
import {
  Ator,
  ehEstadoFinal,
  ErroTransicao,
  ROTULOS_STATUS,
  StatusSolicitacao,
  validarTransicao,
} from '../../domain/maquina-estados';
import { ErroModalidade, validarLimitesModalidade } from '../../domain/modalidades';
import { simularPrice } from '../../domain/price';
import { UsuariosService } from '../usuarios/usuarios.service';
import { Comentario, ComentarioDocument, TipoComentario } from './comentario.schema';
import { EntradaHistorico, NivelRisco, Solicitacao, SolicitacaoDocument } from './solicitacao.schema';
import { idDe } from './solicitacoes.apresentador';
import { FiltroSolicitacoesDto, NovaSolicitacaoDto, NovoComentarioDto, PropostaDto } from './solicitacoes.dto';

export const VALIDADE_PROPOSTA_DIAS = 7;
const DIA_MS = 24 * 60 * 60 * 1000;
export const NOME_SISTEMA = 'Sistema';
export const OBSERVACAO_EXPIRACAO = `Proposta expirada: não foi aceita em ${VALIDADE_PROPOSTA_DIAS} dias.`;

const ROTULOS_RISCO: Record<NivelRisco, string> = {
  [NivelRisco.BAIXO]: 'baixo',
  [NivelRisco.MEDIO]: 'médio',
  [NivelRisco.ALTO]: 'alto',
};

export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
  limite: number;
}

@Injectable()
export class SolicitacoesService {
  constructor(
    @InjectModel(Solicitacao.name) private readonly solicitacoes: Model<Solicitacao>,
    @InjectModel(Comentario.name) private readonly comentarios: Model<Comentario>,
    private readonly usuarios: UsuariosService,
  ) {}

  // ---------------------------------------------------------------- leitura

  private popular<T extends { populate: (caminho: string, campos: string) => T }>(consulta: T): T {
    return consulta.populate('clienteId', 'nome cpfCifrado').populate('analistaResponsavelId', 'nome');
  }

  /**
   * Busca a solicitação respeitando o controle de acesso: o cliente só enxerga
   * as próprias. Para os demais casos devolve 404, sem revelar se o id existe.
   */
  async obter(id: string, usuario: UsuarioAutenticado): Promise<SolicitacaoDocument> {
    await this.expirarVencidas();
    const doc = await this.popular(this.solicitacoes.findById(id)).exec();
    if (!doc || (usuario.papel === Papel.CLIENTE && idDe(doc.clienteId) !== usuario.id)) {
      throw new NotFoundException('Solicitação não encontrada.');
    }
    return doc;
  }

  async listarDoCliente(cliente: UsuarioAutenticado): Promise<SolicitacaoDocument[]> {
    await this.expirarVencidas();
    return this.popular(this.solicitacoes.find({ clienteId: new Types.ObjectId(cliente.id) }))
      .sort({ criadoEm: -1 })
      .exec();
  }

  async listar(filtro: FiltroSolicitacoesDto): Promise<Pagina<SolicitacaoDocument>> {
    await this.expirarVencidas();
    const consulta: FilterQuery<Solicitacao> = {};
    if (filtro.modalidade) consulta.modalidade = filtro.modalidade;
    if (filtro.status) consulta.status = filtro.status;
    if (filtro.risco) consulta.nivelRisco = filtro.risco;
    if (filtro.acimaDoLimite !== undefined) consulta.acimaDoLimiteRenda = filtro.acimaDoLimite;
    if (filtro.responsavelId) consulta.analistaResponsavelId = new Types.ObjectId(filtro.responsavelId);
    if (filtro.valorMin !== undefined || filtro.valorMax !== undefined) {
      consulta.valorSolicitadoCentavos = {
        ...(filtro.valorMin !== undefined ? { $gte: filtro.valorMin } : {}),
        ...(filtro.valorMax !== undefined ? { $lte: filtro.valorMax } : {}),
      };
    }
    const periodo = intervaloDeDatas(filtro.dataInicio, filtro.dataFim);
    if (periodo) {
      consulta.criadoEm = periodo;
    }
    const pagina = filtro.pagina ?? 1;
    const limite = filtro.limite ?? 20;
    const [itens, total] = await Promise.all([
      this.popular(this.solicitacoes.find(consulta))
        .sort({ criadoEm: -1 })
        .skip((pagina - 1) * limite)
        .limit(limite)
        .exec(),
      this.solicitacoes.countDocuments(consulta).exec(),
    ]);
    return { itens, total, pagina, limite };
  }

  // ---------------------------------------------------------------- criação

  async criar(cliente: UsuarioAutenticado, dto: NovaSolicitacaoDto): Promise<SolicitacaoDocument> {
    let config;
    try {
      config = validarLimitesModalidade(dto.modalidade, dto.valorCentavos, dto.parcelas);
    } catch (erro) {
      if (erro instanceof ErroModalidade) {
        throw new BadRequestException(erro.message);
      }
      throw erro;
    }
    const simulacao = simularPrice(dto.valorCentavos, config.taxaMensalBps, dto.parcelas);
    const comprometimento = calcularComprometimento(simulacao.parcelaCentavos, dto.rendaMensalCentavos);
    const agora = new Date();
    const criada = await this.solicitacoes.create({
      clienteId: new Types.ObjectId(cliente.id),
      modalidade: dto.modalidade,
      valorSolicitadoCentavos: dto.valorCentavos,
      prazoParcelas: dto.parcelas,
      finalidade: dto.finalidade,
      rendaMensalCentavos: dto.rendaMensalCentavos,
      taxaReferenciaBps: config.taxaMensalBps,
      parcelaEstimadaCentavos: simulacao.parcelaCentavos,
      custoTotalEstimadoCentavos: simulacao.custoTotalCentavos,
      comprometimentoBps: comprometimento.comprometimentoBps,
      acimaDoLimiteRenda: comprometimento.acimaDoLimite,
      status: StatusSolicitacao.SOLICITADA,
      historico: [
        {
          statusAnterior: null,
          novoStatus: StatusSolicitacao.SOLICITADA,
          dataHora: agora,
          usuarioId: new Types.ObjectId(cliente.id),
          usuarioNome: cliente.nome,
          ator: Ator.CLIENTE,
          observacao: 'Solicitação registrada.',
        },
      ],
    });
    return criada;
  }

  // ------------------------------------------------------------- transições

  /**
   * Único ponto que muda o status. Valida a transição na máquina de estados e
   * grava status + entrada de histórico em uma só operação atômica,
   * condicionada ao status lido: se outra pessoa alterou a solicitação nesse
   * intervalo, nada é gravado e a chamada falha com 409.
   */
  private async transicionar(
    doc: SolicitacaoDocument,
    para: StatusSolicitacao,
    ator: Ator,
    usuario: UsuarioAutenticado | null,
    observacao: string | null | undefined,
    campos: Record<string, unknown> = {},
  ): Promise<SolicitacaoDocument> {
    try {
      validarTransicao(doc.status, para, ator, observacao);
    } catch (erro) {
      if (!(erro instanceof ErroTransicao)) {
        throw erro;
      }
      if (erro.motivo === 'ATOR_NAO_AUTORIZADO') {
        throw new ForbiddenException(erro.message);
      }
      if (erro.motivo === 'OBSERVACAO_OBRIGATORIA') {
        throw new BadRequestException(erro.message);
      }
      throw new ConflictException(erro.message);
    }
    const entrada: EntradaHistorico = {
      statusAnterior: doc.status,
      novoStatus: para,
      dataHora: new Date(),
      usuarioId: usuario ? new Types.ObjectId(usuario.id) : null,
      usuarioNome: usuario ? usuario.nome : NOME_SISTEMA,
      ator,
      observacao: (observacao ?? '').trim() || null,
    };
    const atualizada = await this.solicitacoes
      .findOneAndUpdate(
        { _id: doc._id, status: doc.status },
        { $set: { status: para, ...campos }, $push: { historico: entrada } },
        { new: true },
      )
      .exec();
    if (!atualizada) {
      throw new ConflictException('A solicitação foi alterada por outra pessoa. Atualize a página e tente de novo.');
    }
    return atualizada;
  }

  // -------------------------------------------------------- ações do analista

  async iniciarAnalise(id: string, analista: UsuarioAutenticado, observacao?: string): Promise<void> {
    const doc = await this.obter(id, analista);
    const campos = doc.analistaResponsavelId ? {} : { analistaResponsavelId: new Types.ObjectId(analista.id) };
    await this.transicionar(doc, StatusSolicitacao.EM_ANALISE, Ator.ANALISTA, analista, observacao, campos);
  }

  async classificarRisco(id: string, analista: UsuarioAutenticado, nivelRisco: NivelRisco): Promise<void> {
    const doc = await this.obter(id, analista);
    this.exigirEmAndamento(doc, 'classificar o risco');
    await this.solicitacoes.updateOne({ _id: doc._id }, { $set: { nivelRisco } }).exec();
    await this.registrarEvento(doc, analista, `Risco classificado como ${ROTULOS_RISCO[nivelRisco]}.`);
  }

  async atribuirResponsavel(id: string, analista: UsuarioAutenticado, analistaId: string): Promise<void> {
    const doc = await this.obter(id, analista);
    this.exigirEmAndamento(doc, 'atribuir responsável');
    const responsavel = await this.usuarios.buscarAnalistaAtivo(analistaId);
    await this.solicitacoes.updateOne({ _id: doc._id }, { $set: { analistaResponsavelId: responsavel._id } }).exec();
    await this.registrarEvento(doc, analista, `Responsável definido: ${responsavel.nome}.`);
  }

  async solicitarDocumentos(id: string, analista: UsuarioAutenticado, descricao: string): Promise<void> {
    const doc = await this.obter(id, analista);
    await this.transicionar(doc, StatusSolicitacao.PENDENTE_DOCUMENTACAO, Ator.ANALISTA, analista, descricao);
    await this.comentarios.create({
      solicitacaoId: doc._id,
      autorId: new Types.ObjectId(analista.id),
      autorNome: analista.nome,
      papelAutor: Ator.ANALISTA,
      tipo: TipoComentario.PENDENCIA,
      texto: descricao,
    });
  }

  async aprovar(id: string, analista: UsuarioAutenticado, dto: PropostaDto): Promise<void> {
    const doc = await this.obter(id, analista);
    if (doc.status === StatusSolicitacao.EM_ANALISE && !doc.nivelRisco) {
      throw new BadRequestException('Classifique o nível de risco antes de aprovar.');
    }
    const simulacao = simularPrice(dto.valorCentavos, dto.taxaMensalBps, dto.parcelas);
    // A regra dos 30% é reavaliada com a parcela da proposta, que pode diferir da simulada.
    const comprometimento = calcularComprometimento(simulacao.parcelaCentavos, doc.rendaMensalCentavos);
    const agora = new Date();
    await this.transicionar(doc, StatusSolicitacao.APROVADA, Ator.ANALISTA, analista, dto.observacao, {
      decididaEm: agora,
      proposta: {
        valorCentavos: dto.valorCentavos,
        taxaMensalBps: dto.taxaMensalBps,
        parcelas: dto.parcelas,
        parcelaCentavos: simulacao.parcelaCentavos,
        custoTotalCentavos: simulacao.custoTotalCentavos,
        comprometimentoBps: comprometimento.comprometimentoBps,
        acimaDoLimiteRenda: comprometimento.acimaDoLimite,
        aprovadaEm: agora,
        expiraEm: new Date(agora.getTime() + VALIDADE_PROPOSTA_DIAS * DIA_MS),
      },
    });
  }

  async reprovar(id: string, analista: UsuarioAutenticado, motivo: string): Promise<void> {
    const doc = await this.obter(id, analista);
    await this.transicionar(doc, StatusSolicitacao.REPROVADA, Ator.ANALISTA, analista, motivo, {
      decididaEm: new Date(),
      motivoReprovacao: motivo,
    });
  }

  // --------------------------------------------------------- ações do cliente

  async responderPendencia(id: string, cliente: UsuarioAutenticado, texto: string): Promise<void> {
    const doc = await this.obter(id, cliente);
    await this.transicionar(doc, StatusSolicitacao.EM_ANALISE, Ator.CLIENTE, cliente, texto);
    await this.comentarios.create({
      solicitacaoId: doc._id,
      autorId: new Types.ObjectId(cliente.id),
      autorNome: cliente.nome,
      papelAutor: Ator.CLIENTE,
      tipo: TipoComentario.RESPOSTA,
      texto,
    });
  }

  async aceitarProposta(id: string, cliente: UsuarioAutenticado, observacao?: string): Promise<void> {
    // obter() já cancela propostas vencidas; uma proposta expirada chega aqui como CANCELADA.
    const doc = await this.obter(id, cliente);
    await this.transicionar(doc, StatusSolicitacao.CONTRATADA, Ator.CLIENTE, cliente, observacao, {
      contratadaEm: new Date(),
    });
  }

  async recusarProposta(id: string, cliente: UsuarioAutenticado, motivo: string): Promise<void> {
    const doc = await this.obter(id, cliente);
    if (doc.status !== StatusSolicitacao.APROVADA) {
      throw new ConflictException('Só é possível recusar uma proposta aprovada.');
    }
    await this.transicionar(doc, StatusSolicitacao.CANCELADA, Ator.CLIENTE, cliente, motivo);
  }

  async cancelar(id: string, cliente: UsuarioAutenticado, motivo: string): Promise<void> {
    const doc = await this.obter(id, cliente);
    await this.transicionar(doc, StatusSolicitacao.CANCELADA, Ator.CLIENTE, cliente, motivo);
  }

  // --------------------------------------------------------------- expiração

  /**
   * Cancela propostas aprovadas e não aceitas dentro da validade. É chamado
   * pelo job agendado e também antes de cada leitura, porque a hospedagem
   * gratuita hiberna e o job sozinho não garantiria o prazo.
   */
  async expirarVencidas(agora: Date = new Date()): Promise<number> {
    const vencidas = await this.solicitacoes
      .find({ status: StatusSolicitacao.APROVADA, 'proposta.expiraEm': { $lte: agora } })
      .exec();
    let canceladas = 0;
    for (const doc of vencidas) {
      try {
        await this.transicionar(doc, StatusSolicitacao.CANCELADA, Ator.SISTEMA, null, OBSERVACAO_EXPIRACAO);
        canceladas += 1;
      } catch (erro) {
        // Outra requisição já mudou o status (por exemplo, outro processo expirou antes).
        if (!(erro instanceof ConflictException)) {
          throw erro;
        }
      }
    }
    return canceladas;
  }

  // -------------------------------------------------------------- comentários

  async comentar(id: string, usuario: UsuarioAutenticado, dto: NovoComentarioDto): Promise<ComentarioDocument> {
    const doc = await this.obter(id, usuario);
    const cliente = usuario.papel === Papel.CLIENTE;
    return this.comentarios.create({
      solicitacaoId: doc._id,
      autorId: new Types.ObjectId(usuario.id),
      autorNome: usuario.nome,
      papelAutor: cliente ? Ator.CLIENTE : Ator.ANALISTA,
      tipo: TipoComentario.COMENTARIO,
      texto: dto.texto,
      // Cliente nunca cria anotação interna.
      interno: cliente ? false : !!dto.interno,
    });
  }

  async listarComentarios(id: string, usuario: UsuarioAutenticado): Promise<ComentarioDocument[]> {
    const doc = await this.obter(id, usuario);
    const filtro: FilterQuery<Comentario> = { solicitacaoId: doc._id };
    if (usuario.papel === Papel.CLIENTE) {
      filtro.interno = false;
    }
    return this.comentarios.find(filtro).sort({ criadoEm: 1 }).exec();
  }

  private async registrarEvento(doc: SolicitacaoDocument, analista: UsuarioAutenticado, texto: string): Promise<void> {
    await this.comentarios.create({
      solicitacaoId: doc._id,
      autorId: new Types.ObjectId(analista.id),
      autorNome: analista.nome,
      papelAutor: Ator.ANALISTA,
      tipo: TipoComentario.EVENTO,
      texto,
      interno: true,
    });
  }

  private exigirEmAndamento(doc: SolicitacaoDocument, acao: string): void {
    if (ehEstadoFinal(doc.status)) {
      throw new ConflictException(
        `Não é possível ${acao}: a solicitação está "${ROTULOS_STATUS[doc.status]}", um estado final.`,
      );
    }
  }
}
