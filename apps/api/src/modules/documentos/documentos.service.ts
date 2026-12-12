import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, mongo, Types } from 'mongoose';
import { Readable } from 'stream';
import { Papel, UsuarioAutenticado } from '../../common/tipos';
import { ehEstadoFinal } from '../../domain/maquina-estados';
import { SolicitacoesService } from '../solicitacoes/solicitacoes.service';
import { detectarTipoArquivo, limparNomeArquivo, TAMANHO_MAXIMO_BYTES, TipoArquivo } from './tipo-arquivo';

export enum TipoDocumento {
  IDENTIDADE = 'IDENTIDADE',
  COMPROVANTE_RENDA = 'COMPROVANTE_RENDA',
  COMPLEMENTAR = 'COMPLEMENTAR',
}

export interface ArquivoEnviado {
  originalname: string;
  buffer: Buffer;
  size: number;
}

interface Metadados {
  solicitacaoId: Types.ObjectId;
  tipo: TipoDocumento;
  contentType: TipoArquivo;
  enviadoPor: Types.ObjectId;
  enviadoPorNome: string;
}

export interface DocumentoAnexo {
  id: string;
  nome: string;
  tipo: TipoDocumento;
  contentType: TipoArquivo;
  tamanhoBytes: number;
  enviadoPorNome: string;
  enviadoEm: Date;
}

/**
 * Anexos guardados no GridFS do próprio MongoDB (o disco da hospedagem gratuita
 * é efêmero). Todo acesso passa pela checagem de dono da solicitação.
 */
@Injectable()
export class DocumentosService {
  constructor(
    @InjectConnection() private readonly conexao: Connection,
    private readonly solicitacoes: SolicitacoesService,
  ) {}

  private bucket(): mongo.GridFSBucket {
    return new mongo.GridFSBucket(this.conexao.db!, { bucketName: 'documentos' });
  }

  private apresentar(arquivo: mongo.GridFSFile): DocumentoAnexo {
    const metadados = arquivo.metadata as unknown as Metadados;
    return {
      id: arquivo._id.toString(),
      nome: arquivo.filename,
      tipo: metadados.tipo,
      contentType: metadados.contentType,
      tamanhoBytes: arquivo.length,
      enviadoPorNome: metadados.enviadoPorNome,
      enviadoEm: arquivo.uploadDate,
    };
  }

  async anexar(
    solicitacaoId: string,
    usuario: UsuarioAutenticado,
    tipo: TipoDocumento,
    arquivo: ArquivoEnviado | undefined,
  ): Promise<DocumentoAnexo> {
    if (usuario.papel !== Papel.CLIENTE) {
      throw new ForbiddenException('Somente o cliente anexa documentos à solicitação.');
    }
    const solicitacao = await this.solicitacoes.obter(solicitacaoId, usuario);
    if (ehEstadoFinal(solicitacao.status)) {
      throw new ConflictException('A solicitação já foi encerrada e não aceita novos documentos.');
    }
    if (!arquivo || !arquivo.buffer) {
      throw new BadRequestException('Envie o arquivo no campo "arquivo".');
    }
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new BadRequestException('O arquivo deve ter no máximo 5 MB.');
    }
    const contentType = detectarTipoArquivo(arquivo.buffer);
    if (!contentType) {
      throw new BadRequestException('Formato não aceito. Envie PDF, JPG ou PNG.');
    }
    const metadata: Metadados = {
      solicitacaoId: solicitacao._id,
      tipo,
      contentType,
      enviadoPor: new Types.ObjectId(usuario.id),
      enviadoPorNome: usuario.nome,
    };
    const envio = this.bucket().openUploadStream(limparNomeArquivo(arquivo.originalname), { metadata });
    await new Promise<void>((resolver, rejeitar) => {
      Readable.from(arquivo.buffer).pipe(envio).on('finish', resolver).on('error', rejeitar);
    });
    const [gravado] = await this.bucket().find({ _id: envio.id }).toArray();
    return this.apresentar(gravado);
  }

  async listar(solicitacaoId: string, usuario: UsuarioAutenticado): Promise<DocumentoAnexo[]> {
    const solicitacao = await this.solicitacoes.obter(solicitacaoId, usuario);
    const arquivos = await this.bucket()
      .find({ 'metadata.solicitacaoId': solicitacao._id })
      .sort({ uploadDate: 1 })
      .toArray();
    return arquivos.map((arquivo) => this.apresentar(arquivo));
  }

  /** Abre o anexo para download depois de conferir o acesso à solicitação a que ele pertence. */
  async abrir(id: string, usuario: UsuarioAutenticado): Promise<{ documento: DocumentoAnexo; conteudo: Readable }> {
    const [arquivo] = await this.bucket()
      .find({ _id: new Types.ObjectId(id) })
      .toArray();
    if (!arquivo) {
      throw new NotFoundException('Documento não encontrado.');
    }
    const metadados = arquivo.metadata as unknown as Metadados;
    try {
      await this.solicitacoes.obter(metadados.solicitacaoId.toString(), usuario);
    } catch (erro) {
      if (erro instanceof NotFoundException) {
        // Mesma resposta para documento inexistente e documento de outro cliente.
        throw new NotFoundException('Documento não encontrado.');
      }
      throw erro;
    }
    return { documento: this.apresentar(arquivo), conteudo: this.bucket().openDownloadStream(arquivo._id) };
  }
}
