'use client';

import { useState, type FormEvent } from 'react';
import { api, mensagemDeErro } from '@/lib/api';
import { formatarDataHora } from '@/lib/formato';
import type { Comentario, Papel } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, Carregando } from './Basicos';

const ROTULO_TIPO: Partial<Record<Comentario['tipo'], string>> = {
  PENDENCIA: 'Pedido de documentação',
  RESPOSTA: 'Resposta à pendência',
  EVENTO: 'Registro da análise',
};

export function Comentarios({ solicitacaoId, papel, versao = 0 }: { solicitacaoId: string; papel: Papel; versao?: number }) {
  const { dados, erro, carregando, recarregar } = useDados<Comentario[]>(`/solicitacoes/${solicitacaoId}/comentarios?v=${versao}`);
  const [texto, setTexto] = useState('');
  const [interno, setInterno] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const podeComentar = papel !== 'ADMIN';

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!texto.trim()) {
      setErroEnvio('Escreva o comentário.');
      return;
    }
    setErroEnvio(null);
    setEnviando(true);
    try {
      await api.post(`/solicitacoes/${solicitacaoId}/comentarios`, {
        texto: texto.trim(),
        ...(papel === 'ANALISTA' ? { interno } : {}),
      });
      setTexto('');
      setInterno(false);
      recarregar();
    } catch (falha) {
      setErroEnvio(mensagemDeErro(falha));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="space-y-4">
      {erro && <Alerta>{erro}</Alerta>}
      {carregando && !dados && <Carregando />}
      {dados && dados.length === 0 && <p className="text-sm text-tinta-suave">Nenhum comentário ainda.</p>}
      <ul className="space-y-3">
        {dados?.map((c) => (
          <li key={c.id} className={`rounded-md border p-3 ${c.interno ? 'border-alerta/30 bg-alerta-suave' : 'border-borda bg-fundo'}`}>
            <p className="text-xs text-tinta-fraca">
              <span className="font-semibold text-tinta">{c.autorNome}</span> · {formatarDataHora(c.criadoEm)}
              {ROTULO_TIPO[c.tipo] && <> · {ROTULO_TIPO[c.tipo]}</>}
              {c.interno && <> · anotação interna</>}
            </p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{c.texto}</p>
          </li>
        ))}
      </ul>
      {podeComentar && (
        <form onSubmit={enviar} noValidate className="space-y-2">
          <label htmlFor="novo-comentario" className="rotulo">
            Novo comentário
          </label>
          <textarea
            id="novo-comentario"
            className="campo"
            rows={2}
            maxLength={2000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {papel === 'ANALISTA' && (
            <label className="flex items-center gap-2 text-sm text-tinta-suave">
              <input type="checkbox" checked={interno} onChange={(e) => setInterno(e.target.checked)} />
              Anotação interna (o cliente não vê)
            </label>
          )}
          {erroEnvio && <Alerta>{erroEnvio}</Alerta>}
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Comentar'}
          </button>
        </form>
      )}
    </div>
  );
}
