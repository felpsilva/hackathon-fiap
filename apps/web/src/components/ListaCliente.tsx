'use client';

import Link from 'next/link';
import { formatarCentavos, formatarData } from '@/lib/formato';
import type { Solicitacao } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, Carregando, SeloStatus } from './Basicos';

const CHAMADA: Partial<Record<Solicitacao['status'], string>> = {
  APROVADA: 'Proposta disponível: responda até o vencimento.',
  PENDENTE_DOCUMENTACAO: 'Pendência: envie o que foi pedido.',
};

export function ListaCliente() {
  const { dados, erro, carregando } = useDados<Solicitacao[]>('/solicitacoes/minhas');

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Minhas solicitações</h1>
        <Link href="/cliente/nova" className="botao botao-primario">
          Nova solicitação
        </Link>
      </div>
      <div className="mt-5 space-y-3">
        {erro && <Alerta>{erro}</Alerta>}
        {carregando && <Carregando />}
        {dados && dados.length === 0 && (
          <div className="cartao text-center">
            <p className="font-medium">Você ainda não tem solicitações.</p>
            <p className="mt-1 text-sm text-tinta-suave">Simule e peça seu crédito em poucos minutos.</p>
          </div>
        )}
        {dados?.map((s) => (
          <Link key={s.id} href={`/cliente/solicitacoes/${s.id}`} className="cartao block transition-colors hover:border-marca">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{s.modalidadeNome}</p>
                <p className="numero text-sm text-tinta-suave">
                  {formatarCentavos(s.valorSolicitadoCentavos)} em {s.prazoParcelas}x · pedido em {formatarData(s.criadoEm)}
                </p>
              </div>
              <SeloStatus status={s.status} rotulo={s.statusRotulo} />
            </div>
            {CHAMADA[s.status] && <p className="mt-2 text-sm font-medium text-alerta">{CHAMADA[s.status]}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
