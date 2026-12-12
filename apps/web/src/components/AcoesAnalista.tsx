'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { percentualParaBps, reaisParaCentavos, rotuloRisco } from '@/lib/formato';
import type { Analista, NivelRisco, Solicitacao } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta } from './Basicos';
import { CampoMoeda } from './CampoMoeda';
import { FormularioAcao } from './FormularioAcao';

const NIVEIS: NivelRisco[] = ['BAIXO', 'MEDIO', 'ALTO'];

/** Converte centavos no texto que o campo de valor espera ("8000,00"). */
const emReais = (centavos: number) => `${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, '0')}`;
const emPercentual = (bps: number) => `${Math.floor(bps / 100)},${String(bps % 100).padStart(2, '0')}`;

export function AcoesAnalista({ solicitacao, aoAtualizar }: { solicitacao: Solicitacao; aoAtualizar: (s: Solicitacao) => void }) {
  const { dados: analistas } = useDados<Analista[]>(solicitacao.estadoFinal ? null : '/analistas');
  const [risco, setRisco] = useState<NivelRisco>(solicitacao.nivelRisco ?? 'MEDIO');
  const [responsavel, setResponsavel] = useState(solicitacao.analistaResponsavel?.id ?? '');
  const [valor, setValor] = useState(emReais(solicitacao.valorSolicitadoCentavos));
  const [taxa, setTaxa] = useState(emPercentual(solicitacao.taxaReferenciaBps));
  const [parcelas, setParcelas] = useState(String(solicitacao.prazoParcelas));

  if (solicitacao.estadoFinal || solicitacao.status === 'APROVADA') {
    return null;
  }

  const base = `/solicitacoes/${solicitacao.id}`;
  const post = (acao: string, corpo: object = {}) => api.post<Solicitacao>(`${base}/${acao}`, corpo).then(aoAtualizar);
  const patch = (acao: string, corpo: object) => api.patch<Solicitacao>(`${base}/${acao}`, corpo).then(aoAtualizar);
  const { status } = solicitacao;

  const validarProposta = (): string | null => {
    if (!reaisParaCentavos(valor)) return 'Informe o valor aprovado.';
    if (percentualParaBps(taxa) === null) return 'Informe a taxa de juros ao mês.';
    if (!Number.isInteger(Number(parcelas)) || Number(parcelas) < 1) return 'Informe o número de parcelas.';
    return null;
  };

  return (
    <section className="cartao space-y-4" aria-labelledby="titulo-acoes">
      <h2 id="titulo-acoes" className="titulo-secao">
        Análise
      </h2>
      {status === 'PENDENTE_DOCUMENTACAO' && (
        <Alerta tipo="info">Aguardando o cliente enviar a documentação pedida.</Alerta>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormularioAcao acao="Classificar risco" aoConfirmar={() => patch('risco', { nivelRisco: risco })}>
          <label htmlFor="nivel-risco" className="rotulo">
            Nível de risco
          </label>
          <select id="nivel-risco" className="campo" value={risco} onChange={(e) => setRisco(e.target.value as NivelRisco)}>
            {NIVEIS.map((n) => (
              <option key={n} value={n}>
                {rotuloRisco(n)}
              </option>
            ))}
          </select>
        </FormularioAcao>

        <FormularioAcao
          acao="Atribuir responsável"
          validar={() => (responsavel ? null : 'Escolha o analista.')}
          aoConfirmar={() => patch('responsavel', { analistaId: responsavel })}
        >
          <label htmlFor="responsavel" className="rotulo">
            Analista responsável
          </label>
          <select id="responsavel" className="campo" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            <option value="">Selecione…</option>
            {analistas?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </FormularioAcao>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-borda pt-4">
        {status === 'SOLICITADA' && (
          <FormularioAcao
            acao="Iniciar análise"
            estilo="primario"
            rotuloTexto="Observação"
            aoConfirmar={(observacao) => post('iniciar-analise', observacao ? { observacao } : {})}
          />
        )}
        {status === 'EM_ANALISE' && (
          <>
            <FormularioAcao
              acao="Aprovar com proposta"
              estilo="primario"
              rotuloTexto="Observação"
              validar={validarProposta}
              aoConfirmar={(observacao) =>
                post('aprovar', {
                  valorCentavos: reaisParaCentavos(valor),
                  taxaMensalBps: percentualParaBps(taxa),
                  parcelas: Number(parcelas),
                  ...(observacao ? { observacao } : {}),
                })
              }
            >
              {!solicitacao.nivelRisco && <Alerta tipo="aviso">Classifique o risco antes de aprovar.</Alerta>}
              <div className="grid gap-3 sm:grid-cols-3">
                <CampoMoeda rotulo="Valor aprovado" valor={valor} aoMudar={setValor} obrigatorio />
                <CampoMoeda rotulo="Taxa de juros" valor={taxa} aoMudar={setTaxa} prefixo="" sufixo="% a.m." obrigatorio />
                <div>
                  <label htmlFor="parcelas-proposta" className="rotulo">
                    Parcelas
                  </label>
                  <input
                    id="parcelas-proposta"
                    type="number"
                    min={1}
                    className="campo numero"
                    value={parcelas}
                    onChange={(e) => setParcelas(e.target.value)}
                    required
                  />
                </div>
              </div>
            </FormularioAcao>
            <FormularioAcao
              acao="Solicitar documentos"
              rotuloTexto="O que o cliente precisa enviar"
              textoObrigatorio
              aoConfirmar={(observacao) => post('solicitar-documentos', { observacao })}
            />
            <FormularioAcao
              acao="Reprovar"
              estilo="perigo"
              rotuloTexto="Motivo da reprovação"
              textoObrigatorio
              aoConfirmar={(observacao) => post('reprovar', { observacao })}
            />
          </>
        )}
      </div>
    </section>
  );
}
