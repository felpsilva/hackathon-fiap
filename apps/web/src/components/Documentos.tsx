'use client';

import { useState, type FormEvent } from 'react';
import { api, mensagemDeErro } from '@/lib/api';
import { formatarDataHora, formatarTamanho, rotuloDocumento } from '@/lib/formato';
import type { Documento, TipoDocumento } from '@/lib/tipos';
import { useDados } from '@/lib/useDados';
import { Alerta, Carregando } from './Basicos';

const TIPOS: TipoDocumento[] = ['IDENTIDADE', 'COMPROVANTE_RENDA', 'COMPLEMENTAR'];
const LIMITE_BYTES = 5 * 1024 * 1024;

export function Documentos({ solicitacaoId, podeAnexar }: { solicitacaoId: string; podeAnexar: boolean }) {
  const { dados, erro, carregando, recarregar } = useDados<Documento[]>(`/solicitacoes/${solicitacaoId}/documentos`);
  const [tipo, setTipo] = useState<TipoDocumento>('COMPLEMENTAR');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [chave, setChave] = useState(0);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!arquivo) {
      setErroEnvio('Escolha o arquivo.');
      return;
    }
    if (arquivo.size > LIMITE_BYTES) {
      setErroEnvio('O arquivo deve ter no máximo 5 MB.');
      return;
    }
    setErroEnvio(null);
    setEnviando(true);
    try {
      const formulario = new FormData();
      formulario.append('tipo', tipo);
      formulario.append('arquivo', arquivo);
      await api.enviar(`/solicitacoes/${solicitacaoId}/documentos`, formulario);
      setArquivo(null);
      setChave((c) => c + 1);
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
      {dados && dados.length === 0 && <p className="text-sm text-tinta-suave">Nenhum documento anexado.</p>}
      <ul className="divide-y divide-borda">
        {dados?.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p className="text-sm font-medium">{rotuloDocumento(d.tipo)}</p>
              <p className="numero text-xs text-tinta-fraca">
                {d.nome} · {formatarTamanho(d.tamanhoBytes)} · {formatarDataHora(d.enviadoEm)}
              </p>
            </div>
            <a href={`/api/documentos/${d.id}`} className="botao" download>
              Baixar<span className="sr-only"> {d.nome}</span>
            </a>
          </li>
        ))}
      </ul>
      {podeAnexar && (
        <form onSubmit={enviar} noValidate className="grid gap-3 border-t border-borda pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="tipo-documento" className="rotulo">
              Tipo
            </label>
            <select id="tipo-documento" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {rotuloDocumento(t)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="arquivo-documento" className="rotulo">
              Arquivo (PDF, JPG ou PNG, até 5 MB)
            </label>
            <input
              key={chave}
              id="arquivo-documento"
              type="file"
              className="campo text-sm"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
            />
          </div>
          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Anexar'}
          </button>
          {erroEnvio && (
            <div className="sm:col-span-3">
              <Alerta>{erroEnvio}</Alerta>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
