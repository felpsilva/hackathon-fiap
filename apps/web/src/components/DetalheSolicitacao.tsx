'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatarBps, formatarCentavos, formatarDataHora, formatarTaxaMensal } from '@/lib/formato';
import { useSessao } from '@/lib/sessao';
import type { Solicitacao } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { AcoesAnalista } from './AcoesAnalista';
import { AcoesCliente } from './AcoesCliente';
import { Alerta, AvisoComprometimento, Carregando, Dado, SeloRisco, SeloStatus } from './Basicos';
import { Comentarios } from './Comentarios';
import { Documentos } from './Documentos';
import { LinhaDoTempo } from './LinhaDoTempo';

export function DetalheSolicitacao({ id, anexosPendentes = false }: { id: string; anexosPendentes?: boolean }) {
  const { usuario } = useSessao();
  const { dados: s, erro, carregando, setDados } = useDados<Solicitacao>(`/solicitacoes/${id}`);
  const [versao, setVersao] = useState(0);

  if (!usuario || (carregando && !s)) {
    return <Carregando />;
  }
  if (erro || !s) {
    return <Alerta>{erro ?? 'Solicitação não encontrada.'}</Alerta>;
  }

  const cliente = usuario.papel === 'CLIENTE';
  const atualizar = (nova: Solicitacao) => {
    setDados(nova);
    setVersao((v) => v + 1);
  };

  return (
    <div className="space-y-5">
      <div>
        <Link href={cliente ? '/cliente' : '/analista'} className="text-sm font-medium text-marca hover:underline">
          ← Voltar para a lista
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{s.modalidadeNome}</h1>
          <SeloStatus status={s.status} rotulo={s.statusRotulo} />
          {!cliente && <SeloRisco nivel={s.nivelRisco} />}
          {s.acimaDoLimiteRenda && <AvisoComprometimento />}
        </div>
      </div>

      {anexosPendentes && (
        <Alerta tipo="aviso">
          Sua solicitação foi registrada, mas os comprovantes não foram enviados. Anexe-os na seção Documentos.
        </Alerta>
      )}

      {s.status === 'REPROVADA' && s.motivoReprovacao && (
        <Alerta>
          <strong>Motivo da reprovação:</strong> {s.motivoReprovacao}
        </Alerta>
      )}

      <section className="cartao" aria-labelledby="titulo-pedido">
        <h2 id="titulo-pedido" className="titulo-secao">
          Pedido
        </h2>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Dado rotulo="Valor solicitado">{formatarCentavos(s.valorSolicitadoCentavos)}</Dado>
          <Dado rotulo="Prazo">{s.prazoParcelas} parcelas</Dado>
          <Dado rotulo="Parcela estimada">{formatarCentavos(s.parcelaEstimadaCentavos)}</Dado>
          <Dado rotulo="Custo total estimado">{formatarCentavos(s.custoTotalEstimadoCentavos)}</Dado>
          <Dado rotulo="Taxa de referência">{formatarTaxaMensal(s.taxaReferenciaBps)}</Dado>
          <Dado rotulo="Renda mensal">
            {s.rendaMensalCentavos !== null ? formatarCentavos(s.rendaMensalCentavos) : s.rendaMensalFaixa}
          </Dado>
          <Dado rotulo="Parcela sobre a renda">{formatarBps(s.comprometimentoBps)}</Dado>
          <Dado rotulo="Registrada em">{formatarDataHora(s.criadoEm)}</Dado>
        </dl>
        <dl className="mt-4 grid gap-4 border-t border-borda pt-4 md:grid-cols-3">
          <Dado rotulo="Finalidade">{s.finalidade}</Dado>
          <Dado rotulo="Cliente">
            {s.cliente.nome ?? '—'}
            {s.cliente.cpf && <span className="text-tinta-fraca"> · CPF {s.cliente.cpf}</span>}
          </Dado>
          <Dado rotulo="Analista responsável">{s.analistaResponsavel?.nome ?? 'Ainda não atribuído'}</Dado>
        </dl>
      </section>

      {s.proposta && (
        <section className="cartao" aria-labelledby="titulo-proposta">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 id="titulo-proposta" className="text-base font-semibold">
              Proposta aprovada
            </h2>
            {s.proposta.acimaDoLimiteRenda && <AvisoComprometimento />}
          </div>
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Dado rotulo="Valor aprovado">{formatarCentavos(s.proposta.valorCentavos)}</Dado>
            <Dado rotulo="Taxa de juros">{formatarTaxaMensal(s.proposta.taxaMensalBps)}</Dado>
            <Dado rotulo="Parcelas">
              {s.proposta.parcelas}x de {formatarCentavos(s.proposta.parcelaCentavos)}
            </Dado>
            <Dado rotulo="Custo total">{formatarCentavos(s.proposta.custoTotalCentavos)}</Dado>
            <Dado rotulo="Parcela sobre a renda">{formatarBps(s.proposta.comprometimentoBps)}</Dado>
            <Dado rotulo="Aprovada em">{formatarDataHora(s.proposta.aprovadaEm)}</Dado>
            <Dado rotulo={s.status === 'APROVADA' ? 'Válida até' : 'Validade'}>{formatarDataHora(s.proposta.expiraEm)}</Dado>
            {s.contratadaEm && <Dado rotulo="Contratada em">{formatarDataHora(s.contratadaEm)}</Dado>}
          </dl>
        </section>
      )}

      {cliente && <AcoesCliente solicitacao={s} aoAtualizar={atualizar} />}
      {usuario.papel === 'ANALISTA' && <AcoesAnalista key={`${s.status}-${s.nivelRisco}`} solicitacao={s} aoAtualizar={atualizar} />}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Comprovantes são dados pessoais: só o cliente dono e o analista têm acesso. */}
        {usuario.papel !== 'ADMIN' && (
          <section className="cartao" aria-labelledby="titulo-documentos">
            <h2 id="titulo-documentos" className="titulo-secao">
              Documentos
            </h2>
            <Documentos solicitacaoId={s.id} podeAnexar={cliente && !s.estadoFinal} />
          </section>
        )}
        <section className="cartao" aria-labelledby="titulo-comentarios">
          <h2 id="titulo-comentarios" className="titulo-secao">
            Comentários
          </h2>
          <Comentarios solicitacaoId={s.id} papel={usuario.papel} versao={versao} />
        </section>
      </div>

      <section className="cartao" aria-labelledby="titulo-historico">
        <h2 id="titulo-historico" className="titulo-secao">
          Histórico
        </h2>
        <LinhaDoTempo historico={s.historico ?? []} />
      </section>
    </div>
  );
}
