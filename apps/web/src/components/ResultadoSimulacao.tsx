import { formatarBps, formatarCentavos, formatarTaxaMensal } from '@/lib/formato';
import type { Simulacao } from '@/lib/tipos';
import { Alerta } from './Basicos';

export function ResultadoSimulacao({ simulacao }: { simulacao: Simulacao }) {
  return (
    <div aria-live="polite" className="rounded-lg border border-marca/30 bg-marca-suave p-4">
      <p className="text-sm text-tinta-suave">
        {simulacao.parcelas} parcelas fixas de
      </p>
      <p className="numero text-3xl font-bold text-marca-forte">{formatarCentavos(simulacao.parcelaCentavos)}</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-tinta-suave">Custo total</dt>
          <dd className="numero font-semibold">{formatarCentavos(simulacao.custoTotalCentavos)}</dd>
        </div>
        <div>
          <dt className="text-tinta-suave">Total de juros</dt>
          <dd className="numero font-semibold">{formatarCentavos(simulacao.jurosTotalCentavos)}</dd>
        </div>
        <div>
          <dt className="text-tinta-suave">Taxa de referência</dt>
          <dd className="numero font-semibold">{formatarTaxaMensal(simulacao.taxaMensalBps)}</dd>
        </div>
        {simulacao.comprometimentoBps !== null && (
          <div>
            <dt className="text-tinta-suave">Parcela sobre a renda</dt>
            <dd className="numero font-semibold">{formatarBps(simulacao.comprometimentoBps)}</dd>
          </div>
        )}
      </dl>
      {simulacao.acimaDoLimiteRenda && (
        <div className="mt-3">
          <Alerta tipo="aviso">
            A parcela passa de {formatarBps(simulacao.limiteComprometimentoBps)} da sua renda. Você ainda pode solicitar,
            mas o pedido será sinalizado na análise. Um prazo maior ou um valor menor reduz a parcela.
          </Alerta>
        </div>
      )}
      <p className="mt-3 text-xs text-tinta-fraca">
        Cálculo pela Tabela Price. A taxa final é definida na análise e pode ser diferente da taxa de referência.
      </p>
    </div>
  );
}
