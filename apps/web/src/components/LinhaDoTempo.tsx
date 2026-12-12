import { formatarDataHora } from '@/lib/formato';
import type { EntradaHistorico } from '@/lib/tipos';

const ATOR: Record<EntradaHistorico['ator'], string> = { CLIENTE: 'cliente', ANALISTA: 'analista', SISTEMA: 'automático' };

/** Histórico imutável de mudanças de status, do mais recente para o mais antigo. */
export function LinhaDoTempo({ historico }: { historico: EntradaHistorico[] }) {
  return (
    <ol className="space-y-4">
      {[...historico].reverse().map((entrada, indice) => (
        <li key={`${entrada.dataHora}-${indice}`} className="relative border-l-2 border-borda pl-4">
          <span aria-hidden="true" className="absolute top-1.5 -left-[5px] h-2 w-2 rounded-full bg-marca" />
          <p className="text-sm font-semibold">
            {entrada.statusAnteriorRotulo ? `${entrada.statusAnteriorRotulo} → ${entrada.novoStatusRotulo}` : entrada.novoStatusRotulo}
          </p>
          <p className="numero text-xs text-tinta-fraca">
            {formatarDataHora(entrada.dataHora)} · {entrada.usuarioNome} ({ATOR[entrada.ator]})
          </p>
          {entrada.observacao && <p className="mt-1 text-sm text-tinta-suave">{entrada.observacao}</p>}
        </li>
      ))}
    </ol>
  );
}
