import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { intervaloDeDatas } from '../../common/periodo';
import { ROTULOS_STATUS, StatusSolicitacao } from '../../domain/maquina-estados';
import { Modalidade, MODALIDADES } from '../../domain/modalidades';
import { NivelRisco, Solicitacao } from '../solicitacoes/solicitacao.schema';
import { SolicitacoesService } from '../solicitacoes/solicitacoes.service';

export interface Periodo {
  dataInicio?: string;
  dataFim?: string;
}

interface Totais {
  total: number;
  volumeSolicitado: number;
  aprovadas: number;
  volumeAprovado: number;
  reprovadas: number;
  contratadas: number;
  volumeContratado: number;
  acimaDoLimite: number;
}

/** Arredonda uma razão para pontos-base usando só inteiros. */
export function razaoEmBps(numerador: number, denominador: number): number | null {
  if (denominador <= 0) {
    return null;
  }
  return Number((BigInt(numerador) * 20_000n + BigInt(denominador)) / (BigInt(denominador) * 2n));
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Solicitacao.name) private readonly solicitacoes: Model<Solicitacao>,
    private readonly servicoSolicitacoes: SolicitacoesService,
  ) {}

  async indicadores(periodo: Periodo = {}) {
    await this.servicoSolicitacoes.expirarVencidas();
    const filtro: FilterQuery<Solicitacao> = {};
    const criadoEm = intervaloDeDatas(periodo.dataInicio, periodo.dataFim);
    if (criadoEm) {
      filtro.criadoEm = criadoEm;
    }
    const teveProposta = { $ne: [{ $ifNull: ['$proposta', null] }, null] };
    const se = (condicao: unknown, valor: unknown) => ({ $cond: [condicao, valor, 0] });

    const [resultado] = await this.solicitacoes
      .aggregate<{
        totais: Totais[];
        tempo: { mediaMs: number | null }[];
        porModalidade: { _id: Modalidade; quantidade: number; volumeSolicitado: number; aprovadas: number }[];
        porStatus: { _id: StatusSolicitacao; quantidade: number }[];
        porRisco: { _id: NivelRisco | null; quantidade: number }[];
      }>([
        { $match: filtro },
        {
          $facet: {
            totais: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  volumeSolicitado: { $sum: '$valorSolicitadoCentavos' },
                  aprovadas: { $sum: se(teveProposta, 1) },
                  volumeAprovado: { $sum: se(teveProposta, '$proposta.valorCentavos') },
                  reprovadas: { $sum: se({ $eq: ['$status', StatusSolicitacao.REPROVADA] }, 1) },
                  contratadas: { $sum: se({ $eq: ['$status', StatusSolicitacao.CONTRATADA] }, 1) },
                  volumeContratado: {
                    $sum: se({ $eq: ['$status', StatusSolicitacao.CONTRATADA] }, '$proposta.valorCentavos'),
                  },
                  acimaDoLimite: { $sum: se('$acimaDoLimiteRenda', 1) },
                },
              },
            ],
            tempo: [
              { $match: { decididaEm: { $ne: null } } },
              { $group: { _id: null, mediaMs: { $avg: { $subtract: ['$decididaEm', '$criadoEm'] } } } },
            ],
            porModalidade: [
              {
                $group: {
                  _id: '$modalidade',
                  quantidade: { $sum: 1 },
                  volumeSolicitado: { $sum: '$valorSolicitadoCentavos' },
                  aprovadas: { $sum: se(teveProposta, 1) },
                },
              },
            ],
            porStatus: [{ $group: { _id: '$status', quantidade: { $sum: 1 } } }],
            porRisco: [{ $group: { _id: '$nivelRisco', quantidade: { $sum: 1 } } }],
          },
        },
      ])
      .exec();

    const totais: Totais = resultado.totais[0] ?? {
      total: 0,
      volumeSolicitado: 0,
      aprovadas: 0,
      volumeAprovado: 0,
      reprovadas: 0,
      contratadas: 0,
      volumeContratado: 0,
      acimaDoLimite: 0,
    };
    const mediaMs = resultado.tempo[0]?.mediaMs ?? null;

    return {
      totalSolicitacoes: totais.total,
      volumeSolicitadoCentavos: totais.volumeSolicitado,
      solicitacoesAprovadas: totais.aprovadas,
      volumeAprovadoCentavos: totais.volumeAprovado,
      solicitacoesReprovadas: totais.reprovadas,
      solicitacoesContratadas: totais.contratadas,
      volumeContratadoCentavos: totais.volumeContratado,
      /** Aprovadas ÷ decididas (aprovadas + reprovadas), em pontos-base. Nulo sem decisões. */
      taxaAprovacaoBps: razaoEmBps(totais.aprovadas, totais.aprovadas + totais.reprovadas),
      /** Média entre o registro da solicitação e a decisão, em minutos. Nulo sem decisões. */
      tempoMedioAnaliseMinutos: mediaMs === null ? null : Math.round(mediaMs / 60_000),
      acimaDoLimiteRenda: totais.acimaDoLimite,
      porModalidade: Object.values(Modalidade).map((modalidade) => {
        const linha = resultado.porModalidade.find((item) => item._id === modalidade);
        return {
          modalidade,
          nome: MODALIDADES[modalidade].nome,
          quantidade: linha?.quantidade ?? 0,
          volumeSolicitadoCentavos: linha?.volumeSolicitado ?? 0,
          aprovadas: linha?.aprovadas ?? 0,
        };
      }),
      porStatus: Object.values(StatusSolicitacao).map((status) => ({
        status,
        rotulo: ROTULOS_STATUS[status],
        quantidade: resultado.porStatus.find((item) => item._id === status)?.quantidade ?? 0,
      })),
      porRisco: [...Object.values(NivelRisco), null].map((nivel) => ({
        nivelRisco: nivel,
        quantidade: resultado.porRisco.find((item) => (item._id ?? null) === nivel)?.quantidade ?? 0,
      })),
    };
  }
}
