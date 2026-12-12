'use client';

import { useMemo, useState } from 'react';
import { montarConsulta } from '@/lib/api';
import { formatarBps, formatarCentavos, formatarDuracao, rotuloRisco } from '@/lib/formato';
import type { Indicadores } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, Carregando } from './Basicos';

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="cartao">
      <p className="text-sm text-tinta-suave">{rotulo}</p>
      <p className="numero mt-1 text-2xl font-bold">{valor}</p>
      {detalhe && <p className="numero mt-1 text-xs text-tinta-fraca">{detalhe}</p>}
    </div>
  );
}

interface Linha {
  chave: string;
  rotulo: string;
  quantidade: number;
  detalhe?: string;
}

/**
 * Barras horizontais de uma só cor: comparam quantidades entre categorias.
 * O valor fica sempre escrito ao lado da barra, então a leitura não depende de
 * cor nem de passar o mouse.
 */
function BarrasHorizontais({ titulo, linhas }: { titulo: string; linhas: Linha[] }) {
  const maximo = Math.max(1, ...linhas.map((l) => l.quantidade));
  return (
    <section className="cartao" aria-label={titulo}>
      <h2 className="titulo-secao">{titulo}</h2>
      <ul className="space-y-2.5">
        {linhas.map((linha) => (
          <li key={linha.chave} className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 text-sm" title={linha.detalhe}>
            <span className="truncate text-tinta-suave">{linha.rotulo}</span>
            <span className="h-3 rounded-r-sm bg-fundo" aria-hidden="true">
              <span
                className="block h-3 rounded-r bg-marca"
                style={{ width: `${(linha.quantidade / maximo) * 100}%`, minWidth: linha.quantidade > 0 ? 2 : 0 }}
              />
            </span>
            <span className="numero w-8 text-right font-semibold">{linha.quantidade}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const caminho = useMemo(() => `/dashboard${montarConsulta({ dataInicio, dataFim })}`, [dataInicio, dataFim]);
  const { dados, erro, carregando } = useDados<Indicadores>(caminho);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="d-inicio" className="rotulo">
              Criadas a partir de
            </label>
            <input id="d-inicio" type="date" className="campo" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
          </div>
          <div>
            <label htmlFor="d-fim" className="rotulo">
              Criadas até
            </label>
            <input id="d-fim" type="date" className="campo" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
          </div>
        </div>
      </div>

      {erro && <Alerta>{erro}</Alerta>}
      {carregando && !dados && <Carregando />}

      {dados && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador
              rotulo="Volume solicitado"
              valor={formatarCentavos(dados.volumeSolicitadoCentavos)}
              detalhe={`${dados.totalSolicitacoes} solicitação(ões)`}
            />
            <Indicador
              rotulo="Volume aprovado"
              valor={formatarCentavos(dados.volumeAprovadoCentavos)}
              detalhe={`${dados.solicitacoesAprovadas} aprovada(s) · ${dados.solicitacoesContratadas} contratada(s)`}
            />
            <Indicador
              rotulo="Taxa de aprovação"
              valor={formatarBps(dados.taxaAprovacaoBps)}
              detalhe={`${dados.solicitacoesAprovadas} de ${dados.solicitacoesAprovadas + dados.solicitacoesReprovadas} decidida(s)`}
            />
            <Indicador
              rotulo="Tempo médio de análise"
              valor={formatarDuracao(dados.tempoMedioAnaliseMinutos)}
              detalhe="Do registro até a decisão"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Indicador rotulo="Volume contratado" valor={formatarCentavos(dados.volumeContratadoCentavos)} />
            <Indicador
              rotulo="Parcela acima de 30% da renda"
              valor={String(dados.acimaDoLimiteRenda)}
              detalhe="Solicitações sinalizadas para atenção na análise"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <BarrasHorizontais
              titulo="Solicitações por modalidade"
              linhas={dados.porModalidade.map((m) => ({
                chave: m.modalidade,
                rotulo: m.nome,
                quantidade: m.quantidade,
                detalhe: `${m.nome}: ${m.quantidade} solicitação(ões), ${formatarCentavos(m.volumeSolicitadoCentavos)} solicitados, ${m.aprovadas} aprovada(s)`,
              }))}
            />
            <div className="space-y-4">
              <BarrasHorizontais
                titulo="Solicitações por status"
                linhas={dados.porStatus.map((s) => ({ chave: s.status, rotulo: s.rotulo, quantidade: s.quantidade }))}
              />
              <BarrasHorizontais
                titulo="Solicitações por nível de risco"
                linhas={dados.porRisco.map((r) => ({
                  chave: String(r.nivelRisco),
                  rotulo: rotuloRisco(r.nivelRisco),
                  quantidade: r.quantidade,
                }))}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
