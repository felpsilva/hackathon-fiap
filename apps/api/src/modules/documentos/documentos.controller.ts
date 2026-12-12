import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import type { Response } from 'express';
import { Papeis, UsuarioAtual } from '../../common/decorators';
import { IdValido } from '../../common/id-valido.pipe';
import { Papel, UsuarioAutenticado } from '../../common/tipos';
import { ArquivoEnviado, DocumentosService, TipoDocumento } from './documentos.service';
import { TAMANHO_MAXIMO_BYTES } from './tipo-arquivo';

export class NovoDocumentoDto {
  @ApiProperty({ enum: TipoDocumento, example: TipoDocumento.COMPROVANTE_RENDA })
  @IsEnum(TipoDocumento, { message: 'Tipo de documento inválido.' })
  tipo: TipoDocumento;
}

@ApiTags('Documentos')
@ApiBearerAuth()
@Controller()
export class DocumentosController {
  constructor(private readonly documentos: DocumentosService) {}

  @Post('solicitacoes/:id/documentos')
  @Papeis(Papel.CLIENTE)
  @UseInterceptors(FileInterceptor('arquivo', { limits: { fileSize: TAMANHO_MAXIMO_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Cliente: anexa um comprovante (PDF, JPG ou PNG, até 5 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo', 'tipo'],
      properties: {
        arquivo: { type: 'string', format: 'binary' },
        tipo: { type: 'string', enum: Object.values(TipoDocumento) },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Arquivo ausente, grande demais ou de formato não aceito' })
  anexar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: NovoDocumentoDto,
    @UploadedFile() arquivo: ArquivoEnviado | undefined,
  ) {
    return this.documentos.anexar(id, usuario, dto.tipo, arquivo);
  }

  @Get('solicitacoes/:id/documentos')
  @Papeis(Papel.CLIENTE, Papel.ANALISTA)
  @ApiOperation({ summary: 'Lista os documentos anexados (cliente dono ou analista; o administrador não acessa)' })
  listar(@Param('id', IdValido) id: string, @UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.documentos.listar(id, usuario);
  }

  @Get('documentos/:id')
  @Papeis(Papel.CLIENTE, Papel.ANALISTA)
  @ApiOperation({ summary: 'Baixa um documento (cliente dono ou analista; o administrador não acessa)' })
  @ApiResponse({ status: 404, description: 'Inexistente ou pertencente a outro cliente' })
  async baixar(
    @Param('id', IdValido) id: string,
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { documento, conteudo } = await this.documentos.abrir(id, usuario);
    res.set({
      'Content-Type': documento.contentType,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(documento.nome)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(conteudo);
  }
}
