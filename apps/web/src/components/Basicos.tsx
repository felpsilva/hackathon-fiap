import type { ReactNode } from 'react';
import type { NivelRisco, Status } from '@/lib/tipos';
import { rotuloRisco } from '@/lib/formato';

const ESTILO_STATUS: Record<Status, string> = {
  SOLICITADA: 'bg-info-suave text-info',
  EM_ANALISE: 'bg-info-suave text-info',
  PENDENTE_DOCUMENTACAO: 'bg-alerta-suave text-alerta',
  APROVADA: 'bg-marca-suave text-marca-forte',
  CONTRATADA: 'bg-marca text-white',
  REPROVADA: 'bg-perigo-suave text-perigo',
  CANCELADA: 'bg-fundo text-tinta-suave border border-borda',
};

export function SeloStatus({ status, rotulo }: { status: Status; rotulo: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${ESTILO_STATUS[status]}`}>
      {rotulo}
    </span>
  );
}

const ESTILO_RISCO: Record<NivelRisco, string> = {
  BAIXO: 'bg-marca-suave text-marca-forte',
  MEDIO: 'bg-alerta-suave text-alerta',
  ALTO: 'bg-perigo-suave text-perigo',
};

export function SeloRisco({ nivel }: { nivel: NivelRisco | null | undefined }) {
  const estilo = nivel ? ESTILO_RISCO[nivel] : 'bg-fundo text-tinta-suave border border-borda';
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${estilo}`}>
      Risco: {rotuloRisco(nivel)}
    </span>
  );
}

/** Sinaliza parcela acima de 30% da renda. Texto e ícone, nunca só cor. */
export function AvisoComprometimento({ compacto = false }: { compacto?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-alerta-suave px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-alerta"
      title="A parcela ultrapassa 30% da renda mensal informada"
    >
      <span aria-hidden="true">⚠</span>
      {compacto ? 'Acima de 30%' : 'Parcela acima de 30% da renda'}
    </span>
  );
}

export function Alerta({ tipo = 'erro', children }: { tipo?: 'erro' | 'sucesso' | 'aviso' | 'info'; children: ReactNode }) {
  const estilos = {
    erro: 'border-perigo/30 bg-perigo-suave text-perigo',
    sucesso: 'border-marca/30 bg-marca-suave text-marca-forte',
    aviso: 'border-alerta/30 bg-alerta-suave text-alerta',
    info: 'border-info/30 bg-info-suave text-info',
  } as const;
  return (
    <div role={tipo === 'erro' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm ${estilos[tipo]}`}>
      {children}
    </div>
  );
}

export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-tinta-fraca uppercase">{rotulo}</dt>
      <dd className="numero mt-0.5 text-sm font-medium text-tinta">{children}</dd>
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <p role="status" className="py-8 text-center text-sm text-tinta-suave">
      {texto}
    </p>
  );
}
