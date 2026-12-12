'use client';

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { mensagemDeErro } from '@/lib/api';
import { Alerta } from './Basicos';

interface Props {
  /** Texto do botão que abre o formulário e do botão de confirmação. */
  acao: string;
  /** Rótulo do campo de texto. Sem ele o formulário não pede observação. */
  rotuloTexto?: string;
  textoObrigatorio?: boolean;
  estilo?: 'primario' | 'perigo' | 'neutro';
  /** Campos extras exibidos antes do texto. */
  children?: ReactNode;
  /** Validação extra; devolve a mensagem do problema ou null. */
  validar?: () => string | null;
  aoConfirmar: (texto: string) => Promise<unknown>;
}

const CLASSE = { primario: 'botao botao-primario', perigo: 'botao botao-perigo', neutro: 'botao' } as const;

/** Botão que se abre em um pequeno formulário de confirmação, com motivo quando exigido. */
export function FormularioAcao({ acao, rotuloTexto, textoObrigatorio = false, estilo = 'neutro', children, validar, aoConfirmar }: Props) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!aberto) {
    return (
      <button type="button" className={CLASSE[estilo]} onClick={() => setAberto(true)}>
        {acao}
      </button>
    );
  }

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (rotuloTexto && textoObrigatorio && !texto.trim()) {
      setErro(`Preencha: ${rotuloTexto.toLowerCase()}.`);
      return;
    }
    const problema = validar?.() ?? null;
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await aoConfirmar(texto.trim());
      setAberto(false);
      setTexto('');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate aria-label={acao} className="w-full space-y-3 rounded-md border border-borda bg-fundo p-4">
      <p className="text-sm font-semibold">{acao}</p>
      {children}
      {rotuloTexto && (
        <div>
          <label htmlFor={`${id}-texto`} className="rotulo">
            {rotuloTexto}
            {!textoObrigatorio && <span className="font-normal text-tinta-fraca"> (opcional)</span>}
          </label>
          <textarea
            id={`${id}-texto`}
            className="campo"
            rows={2}
            maxLength={1000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            required={textoObrigatorio}
          />
        </div>
      )}
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex gap-2">
        <button type="submit" className={CLASSE[estilo === 'neutro' ? 'primario' : estilo]} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Confirmar'}
        </button>
        <button type="button" className="botao" onClick={() => setAberto(false)} disabled={enviando}>
          Voltar
        </button>
      </div>
    </form>
  );
}
