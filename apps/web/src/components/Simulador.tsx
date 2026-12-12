'use client';

import { useEffect, useId, useState } from 'react';
import { formatarCentavos, formatarTaxaMensal } from '@/lib/formato';
import { useSimulacao, type EntradaSimulacao } from '@/lib/useSimulacao';
import { Alerta } from './Basicos';
import { CampoMoeda } from './CampoMoeda';
import { ResultadoSimulacao } from './ResultadoSimulacao';

interface Props {
  inicial?: Partial<EntradaSimulacao>;
  /** Avisa quem usa o simulador a cada mudança (formulário de solicitação). */
  aoMudar?: (entrada: EntradaSimulacao, valida: boolean) => void;
  rendaObrigatoria?: boolean;
}

export function Simulador({ inicial, aoMudar, rendaObrigatoria = false }: Props) {
  const id = useId();
  const [entrada, setEntrada] = useState<EntradaSimulacao>({
    modalidade: inicial?.modalidade ?? 'EMPRESTIMO_PESSOAL',
    valor: inicial?.valor ?? '10.000,00',
    parcelas: inicial?.parcelas ?? '12',
    renda: inicial?.renda ?? '',
  });
  const { modalidades, config, resultado, problema, erro, calculando } = useSimulacao(entrada);
  const faltaRenda = rendaObrigatoria && !entrada.renda.trim();
  const valida = !problema && !faltaRenda && modalidades.length > 0;

  useEffect(() => {
    aoMudar?.(entrada, valida);
  }, [aoMudar, entrada, valida]);

  const mudar = (campo: keyof EntradaSimulacao) => (valor: string) => setEntrada((atual) => ({ ...atual, [campo]: valor }));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div>
          <label htmlFor={`${id}-modalidade`} className="rotulo">
            Modalidade
          </label>
          <select
            id={`${id}-modalidade`}
            className="campo"
            value={entrada.modalidade}
            onChange={(evento) => mudar('modalidade')(evento.target.value)}
          >
            {modalidades.length === 0 && <option value={entrada.modalidade}>Carregando…</option>}
            {modalidades.map((m) => (
              <option key={m.modalidade} value={m.modalidade}>
                {m.nome}
              </option>
            ))}
          </select>
          {config && (
            <p className="mt-1 text-xs text-tinta-fraca">
              {config.descricao} Taxa de referência: {formatarTaxaMensal(config.taxaMensalBps)}
            </p>
          )}
        </div>
        <CampoMoeda
          rotulo="Valor desejado"
          valor={entrada.valor}
          aoMudar={mudar('valor')}
          obrigatorio
          ajuda={
            config
              ? `De ${formatarCentavos(config.valorMinimoCentavos)} a ${formatarCentavos(config.valorMaximoCentavos)}`
              : undefined
          }
        />
        <div>
          <label htmlFor={`${id}-parcelas`} className="rotulo">
            Prazo (parcelas)
          </label>
          <input
            id={`${id}-parcelas`}
            type="number"
            inputMode="numeric"
            className="campo numero"
            min={config?.prazoMinimo ?? 1}
            max={config?.prazoMaximo ?? 420}
            value={entrada.parcelas}
            required
            onChange={(evento) => mudar('parcelas')(evento.target.value)}
          />
          {config && (
            <p className="mt-1 text-xs text-tinta-fraca">
              De {config.prazoMinimo} a {config.prazoMaximo} parcelas
            </p>
          )}
        </div>
        <CampoMoeda
          rotulo={rendaObrigatoria ? 'Renda mensal' : 'Renda mensal (opcional)'}
          valor={entrada.renda}
          aoMudar={mudar('renda')}
          obrigatorio={rendaObrigatoria}
          ajuda="Usada para verificar se a parcela cabe em 30% da sua renda"
        />
      </div>
      <div className="space-y-3">
        {erro && <Alerta>{erro}</Alerta>}
        {problema && <Alerta tipo="info">{problema}</Alerta>}
        {resultado && !problema && <ResultadoSimulacao simulacao={resultado} />}
        {calculando && !resultado && (
          <p role="status" className="text-sm text-tinta-suave">
            Calculando…
          </p>
        )}
      </div>
    </div>
  );
}
