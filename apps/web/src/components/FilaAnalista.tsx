'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { montarConsulta } from '@/lib/api';
import { formatarBps, formatarCentavos, formatarData, reaisParaCentavos } from '@/lib/formato';
import type { Modalidade, Pagina, Solicitacao } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, AvisoComprometimento, Carregando, SeloRisco, SeloStatus } from './Basicos';

const STATUS = [
  ['SOLICITADA', 'Solicitada'],
  ['EM_ANALISE', 'Em análise'],
  ['PENDENTE_DOCUMENTACAO', 'Pendente de documentação'],
  ['APROVADA', 'Aprovada'],
  ['REPROVADA', 'Reprovada'],
  ['CONTRATADA', 'Contratada'],
  ['CANCELADA', 'Cancelada'],
] as const;

const FILTROS_VAZIOS = { modalidade: '', status: '', risco: '', valorMin: '', valorMax: '', dataInicio: '', dataFim: '', acimaDoLimite: false };
type Filtros = typeof FILTROS_VAZIOS;
const LIMITE = 20;

export function FilaAnalista() {
  const [rascunho, setRascunho] = useState<Filtros>(FILTROS_VAZIOS);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  const [pagina, setPagina] = useState(1);
  const [erroFiltro, setErroFiltro] = useState<string | null>(null);
  const { dados: modalidades } = useDados<Modalidade[]>('/modalidades');

  const caminho = useMemo(
    () =>
      `/solicitacoes${montarConsulta({
        modalidade: filtros.modalidade,
        status: filtros.status,
        risco: filtros.risco,
        valorMin: filtros.valorMin ? reaisParaCentavos(filtros.valorMin) : null,
        valorMax: filtros.valorMax ? reaisParaCentavos(filtros.valorMax) : null,
        dataInicio: filtros.dataInicio,
        dataFim: filtros.dataFim,
        acimaDoLimite: filtros.acimaDoLimite ? true : null,
        pagina,
        limite: LIMITE,
      })}`,
    [filtros, pagina],
  );
  const { dados, erro, carregando } = useDados<Pagina<Solicitacao>>(caminho);

  const mudar = <C extends keyof Filtros>(campo: C, valor: Filtros[C]) => setRascunho((atual) => ({ ...atual, [campo]: valor }));

  const aplicar = (evento: FormEvent) => {
    evento.preventDefault();
    for (const campo of ['valorMin', 'valorMax'] as const) {
      if (rascunho[campo] && reaisParaCentavos(rascunho[campo]) === null) {
        setErroFiltro('Informe os valores em reais, por exemplo 5.000,00.');
        return;
      }
    }
    setErroFiltro(null);
    setPagina(1);
    setFiltros(rascunho);
  };

  const limpar = () => {
    setRascunho(FILTROS_VAZIOS);
    setFiltros(FILTROS_VAZIOS);
    setPagina(1);
    setErroFiltro(null);
  };

  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.limite)) : 1;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Solicitações</h1>

      <form onSubmit={aplicar} className="cartao" aria-label="Filtros">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="f-modalidade" className="rotulo">
              Modalidade
            </label>
            <select id="f-modalidade" className="campo" value={rascunho.modalidade} onChange={(e) => mudar('modalidade', e.target.value)}>
              <option value="">Todas</option>
              {modalidades?.map((m) => (
                <option key={m.modalidade} value={m.modalidade}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-status" className="rotulo">
              Status
            </label>
            <select id="f-status" className="campo" value={rascunho.status} onChange={(e) => mudar('status', e.target.value)}>
              <option value="">Todos</option>
              {STATUS.map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-risco" className="rotulo">
              Nível de risco
            </label>
            <select id="f-risco" className="campo" value={rascunho.risco} onChange={(e) => mudar('risco', e.target.value)}>
              <option value="">Todos</option>
              <option value="BAIXO">Baixo</option>
              <option value="MEDIO">Médio</option>
              <option value="ALTO">Alto</option>
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" checked={rascunho.acimaDoLimite} onChange={(e) => mudar('acimaDoLimite', e.target.checked)} />
              Só parcela acima de 30% da renda
            </label>
          </div>
          <div>
            <label htmlFor="f-valor-min" className="rotulo">
              Valor mínimo (R$)
            </label>
            <input id="f-valor-min" className="campo numero" inputMode="decimal" value={rascunho.valorMin} onChange={(e) => mudar('valorMin', e.target.value)} />
          </div>
          <div>
            <label htmlFor="f-valor-max" className="rotulo">
              Valor máximo (R$)
            </label>
            <input id="f-valor-max" className="campo numero" inputMode="decimal" value={rascunho.valorMax} onChange={(e) => mudar('valorMax', e.target.value)} />
          </div>
          <div>
            <label htmlFor="f-data-inicio" className="rotulo">
              Criada a partir de
            </label>
            <input id="f-data-inicio" type="date" className="campo" value={rascunho.dataInicio} onChange={(e) => mudar('dataInicio', e.target.value)} />
          </div>
          <div>
            <label htmlFor="f-data-fim" className="rotulo">
              Criada até
            </label>
            <input id="f-data-fim" type="date" className="campo" value={rascunho.dataFim} onChange={(e) => mudar('dataFim', e.target.value)} />
          </div>
        </div>
        {erroFiltro && (
          <div className="mt-3">
            <Alerta>{erroFiltro}</Alerta>
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <button type="submit" className="botao botao-primario">
            Filtrar
          </button>
          <button type="button" className="botao" onClick={limpar}>
            Limpar filtros
          </button>
        </div>
      </form>

      {erro && <Alerta>{erro}</Alerta>}
      {carregando && !dados && <Carregando />}

      {dados && (
        <>
          <p className="text-sm text-tinta-suave" role="status">
            {dados.total === 0 ? 'Nenhuma solicitação encontrada.' : `${dados.total} solicitação(ões) encontrada(s).`}
          </p>
          {dados.total > 0 && (
            <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-borda bg-fundo text-xs tracking-wide text-tinta-fraca uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">Cliente</th>
                    <th scope="col" className="px-4 py-2 font-medium">Modalidade</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Valor</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Parcela ÷ renda</th>
                    <th scope="col" className="px-4 py-2 font-medium">Status</th>
                    <th scope="col" className="px-4 py-2 font-medium">Risco</th>
                    <th scope="col" className="px-4 py-2 font-medium">Responsável</th>
                    <th scope="col" className="px-4 py-2 font-medium">Criada em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {dados.itens.map((s) => (
                    <tr key={s.id} className="hover:bg-fundo">
                      <td className="px-4 py-2">
                        <Link href={`/analista/solicitacoes/${s.id}`} className="font-medium text-marca hover:underline">
                          {s.cliente.nome ?? 'Cliente'}
                        </Link>
                        <div className="numero text-xs text-tinta-fraca">{s.cliente.cpf}</div>
                      </td>
                      <td className="px-4 py-2">{s.modalidadeNome}</td>
                      <td className="numero px-4 py-2 text-right">{formatarCentavos(s.valorSolicitadoCentavos)}</td>
                      <td className="numero px-4 py-2 text-right">
                        {formatarBps(s.comprometimentoBps)}
                        {s.acimaDoLimiteRenda && (
                          <div className="mt-1">
                            <AvisoComprometimento compacto />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <SeloStatus status={s.status} rotulo={s.statusRotulo} />
                      </td>
                      <td className="px-4 py-2">
                        <SeloRisco nivel={s.nivelRisco} />
                      </td>
                      <td className="px-4 py-2">{s.analistaResponsavel?.nome ?? '—'}</td>
                      <td className="numero px-4 py-2">{formatarData(s.criadoEm)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {totalPaginas > 1 && (
            <nav aria-label="Paginação" className="flex items-center justify-between">
              <button type="button" className="botao" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>
                Anterior
              </button>
              <span className="numero text-sm text-tinta-suave">
                Página {pagina} de {totalPaginas}
              </span>
              <button type="button" className="botao" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>
                Próxima
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
