'use client';

import { useId } from 'react';

interface Props {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  ajuda?: string;
  erro?: string | null;
  prefixo?: string;
  sufixo?: string;
  obrigatorio?: boolean;
  desabilitado?: boolean;
}

/** Campo de texto para valores em reais ou percentuais, aceitando vírgula decimal. */
export function CampoMoeda({ rotulo, valor, aoMudar, ajuda, erro, prefixo = 'R$', sufixo, obrigatorio, desabilitado }: Props) {
  const id = useId();
  const descricao = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined;
  return (
    <div>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <div className="relative">
        {prefixo && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-tinta-fraca">
            {prefixo}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={`campo numero ${prefixo ? 'pl-10' : ''} ${sufixo ? 'pr-16' : ''}`}
          value={valor}
          required={obrigatorio}
          disabled={desabilitado}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao}
          onChange={(evento) => aoMudar(evento.target.value.replace(/[^\d.,]/g, ''))}
        />
        {sufixo && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-tinta-fraca">
            {sufixo}
          </span>
        )}
      </div>
      {erro ? (
        <p id={`${id}-erro`} className="mt-1 text-sm text-perigo">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-tinta-fraca">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}
