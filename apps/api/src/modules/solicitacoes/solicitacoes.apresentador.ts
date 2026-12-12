import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { Papel, UsuarioAutenticado } from '../../common/tipos';
import { Ator, ehEstadoFinal, ROTULOS_STATUS, transicoesPossiveis } from '../../domain/maquina-estados';
import { mascararRenda } from '../../domain/mascara';
import { MODALIDADES } from '../../domain/modalidades';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ComentarioDocument } from './comentario.schema';
import { SolicitacaoDocument } from './solicitacao.schema';

type Referencia = Types.ObjectId | { _id: Types.ObjectId; nome?: string; cpfCifrado?: string } | null;

export const idDe = (ref: Referencia): string | null => {
  if (!ref) {
    return null;
  }
  return ref instanceof Types.ObjectId ? ref.toString() : ref._id.toString();
};

const nomeDe = (ref: Referencia): string | null =>
  ref && !(ref instanceof Types.ObjectId) ? (ref.nome ?? null) : null;

/**
 * Monta as respostas da API aplicando as máscaras de dados pessoais conforme
 * quem está vendo (LGPD):
 * - o cliente dono vê CPF e renda completos;
 * - o analista vê o CPF mascarado; a renda completa só no detalhe (precisa dela
 *   para analisar) e em faixa nas listagens;
 * - o administrador vê CPF mascarado e renda sempre em faixa.
 * O nível de risco e as anotações internas não são entregues ao cliente.
 */
@Injectable()
export class SolicitacoesApresentador {
  constructor(private readonly usuarios: UsuariosService) {}

  solicitacao(doc: SolicitacaoDocument, leitor: UsuarioAutenticado, detalhe: boolean) {
    const cliente = doc.clienteId as unknown as Referencia;
    const responsavel = doc.analistaResponsavelId as unknown as Referencia;
    const dono = leitor.papel === Papel.CLIENTE && idDe(cliente) === leitor.id;
    const analista = leitor.papel === Papel.ANALISTA;
    const veRendaCompleta = dono || (analista && detalhe);
    const clientePopulado = cliente && !(cliente instanceof Types.ObjectId) ? cliente : null;

    let cpf: string | null = null;
    if (clientePopulado?.cpfCifrado) {
      cpf = dono ? this.usuarios.cpfCompleto(clientePopulado) : this.usuarios.cpfMascarado(clientePopulado);
    }

    const ator = dono ? Ator.CLIENTE : analista ? Ator.ANALISTA : null;

    return {
      id: doc.id as string,
      modalidade: doc.modalidade,
      modalidadeNome: MODALIDADES[doc.modalidade]?.nome ?? doc.modalidade,
      valorSolicitadoCentavos: doc.valorSolicitadoCentavos,
      prazoParcelas: doc.prazoParcelas,
      finalidade: doc.finalidade,
      rendaMensalCentavos: veRendaCompleta ? doc.rendaMensalCentavos : null,
      rendaMensalFaixa: mascararRenda(doc.rendaMensalCentavos),
      taxaReferenciaBps: doc.taxaReferenciaBps,
      parcelaEstimadaCentavos: doc.parcelaEstimadaCentavos,
      custoTotalEstimadoCentavos: doc.custoTotalEstimadoCentavos,
      comprometimentoBps: doc.comprometimentoBps,
      acimaDoLimiteRenda: doc.acimaDoLimiteRenda,
      nivelRisco: dono ? undefined : doc.nivelRisco,
      status: doc.status,
      statusRotulo: ROTULOS_STATUS[doc.status],
      estadoFinal: ehEstadoFinal(doc.status),
      proximosStatus: ator ? transicoesPossiveis(doc.status, ator) : [],
      cliente: { id: idDe(cliente), nome: nomeDe(cliente), cpf },
      analistaResponsavel: responsavel ? { id: idDe(responsavel), nome: nomeDe(responsavel) } : null,
      proposta: doc.proposta
        ? {
            valorCentavos: doc.proposta.valorCentavos,
            taxaMensalBps: doc.proposta.taxaMensalBps,
            parcelas: doc.proposta.parcelas,
            parcelaCentavos: doc.proposta.parcelaCentavos,
            custoTotalCentavos: doc.proposta.custoTotalCentavos,
            comprometimentoBps: doc.proposta.comprometimentoBps,
            acimaDoLimiteRenda: doc.proposta.acimaDoLimiteRenda,
            aprovadaEm: doc.proposta.aprovadaEm,
            expiraEm: doc.proposta.expiraEm,
          }
        : null,
      motivoReprovacao: doc.motivoReprovacao,
      decididaEm: doc.decididaEm,
      contratadaEm: doc.contratadaEm,
      criadoEm: doc.criadoEm,
      atualizadoEm: doc.atualizadoEm,
      historico: detalhe ? this.historico(doc) : undefined,
    };
  }

  historico(doc: SolicitacaoDocument) {
    return doc.historico.map((entrada) => ({
      statusAnterior: entrada.statusAnterior,
      statusAnteriorRotulo: entrada.statusAnterior ? ROTULOS_STATUS[entrada.statusAnterior] : null,
      novoStatus: entrada.novoStatus,
      novoStatusRotulo: ROTULOS_STATUS[entrada.novoStatus],
      dataHora: entrada.dataHora,
      usuarioId: entrada.usuarioId ? entrada.usuarioId.toString() : null,
      usuarioNome: entrada.usuarioNome,
      ator: entrada.ator,
      observacao: entrada.observacao,
    }));
  }

  comentario(doc: ComentarioDocument) {
    return {
      id: doc.id as string,
      autorId: doc.autorId.toString(),
      autorNome: doc.autorNome,
      papelAutor: doc.papelAutor,
      tipo: doc.tipo,
      texto: doc.texto,
      interno: doc.interno,
      criadoEm: doc.criadoEm,
    };
  }
}
