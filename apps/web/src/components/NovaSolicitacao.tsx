'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState, type FormEvent } from 'react';
import { api, mensagemDeErro } from '@/lib/api';
import { reaisParaCentavos } from '@/lib/formato';
import type { Solicitacao, TipoDocumento } from '@/lib/tipos';
import type { EntradaSimulacao } from '@/lib/useSimulacao';
import { Alerta } from './Basicos';
import { Simulador } from './Simulador';

const TIPOS_ACEITOS = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
const LIMITE_BYTES = 5 * 1024 * 1024;

export function NovaSolicitacao() {
  const router = useRouter();
  const [entrada, setEntrada] = useState<EntradaSimulacao | null>(null);
  const [valida, setValida] = useState(false);
  const [finalidade, setFinalidade] = useState('');
  const [identidade, setIdentidade] = useState<File | null>(null);
  const [comprovante, setComprovante] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const aoMudar = useCallback((nova: EntradaSimulacao, ok: boolean) => {
    setEntrada(nova);
    setValida(ok);
  }, []);

  const validar = (): string | null => {
    if (!entrada || !valida) return 'Confira modalidade, valor, prazo e renda antes de enviar.';
    if (finalidade.trim().length < 3) return 'Conte para que você vai usar o crédito.';
    if (!identidade) return 'Anexe seu documento de identidade.';
    if (!comprovante) return 'Anexe seu comprovante de renda.';
    if ([identidade, comprovante].some((arquivo) => arquivo.size > LIMITE_BYTES)) {
      return 'Cada arquivo deve ter no máximo 5 MB.';
    }
    return null;
  };

  const anexar = (id: string, tipo: TipoDocumento, arquivo: File) => {
    const formulario = new FormData();
    formulario.append('tipo', tipo);
    formulario.append('arquivo', arquivo);
    return api.enviar(`/solicitacoes/${id}/documentos`, formulario);
  };

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    const problema = validar();
    if (problema || !entrada || !identidade || !comprovante) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    let criada: Solicitacao;
    try {
      criada = await api.post<Solicitacao>('/solicitacoes', {
        modalidade: entrada.modalidade,
        valorCentavos: reaisParaCentavos(entrada.valor),
        parcelas: Number(entrada.parcelas),
        finalidade: finalidade.trim(),
        rendaMensalCentavos: reaisParaCentavos(entrada.renda),
      });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
      return;
    }
    try {
      await anexar(criada.id, 'IDENTIDADE', identidade);
      await anexar(criada.id, 'COMPROVANTE_RENDA', comprovante);
      router.push(`/cliente/solicitacoes/${criada.id}`);
    } catch {
      // A solicitação já existe; os anexos podem ser reenviados na página dela.
      router.push(`/cliente/solicitacoes/${criada.id}?anexos=pendentes`);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-6">
      <h1 className="text-2xl font-bold">Nova solicitação de crédito</h1>

      <section className="cartao" aria-labelledby="passo-1">
        <h2 id="passo-1" className="titulo-secao">
          1. Quanto você precisa
        </h2>
        <Simulador aoMudar={aoMudar} rendaObrigatoria />
      </section>

      <section className="cartao" aria-labelledby="passo-2">
        <h2 id="passo-2" className="titulo-secao">
          2. Para que é o crédito
        </h2>
        <label htmlFor="finalidade" className="rotulo">
          Finalidade
        </label>
        <textarea
          id="finalidade"
          className="campo"
          rows={2}
          maxLength={300}
          placeholder="Ex.: reforma da casa, compra de equipamento"
          value={finalidade}
          onChange={(e) => setFinalidade(e.target.value)}
          required
        />
      </section>

      <section className="cartao" aria-labelledby="passo-3">
        <h2 id="passo-3" className="titulo-secao">
          3. Comprovantes
        </h2>
        <p className="mb-3 text-sm text-tinta-suave">PDF, JPG ou PNG, até 5 MB cada.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="identidade" className="rotulo">
              Documento de identidade
            </label>
            <input
              id="identidade"
              type="file"
              accept={TIPOS_ACEITOS}
              className="campo text-sm"
              onChange={(e) => setIdentidade(e.target.files?.[0] ?? null)}
              required
            />
          </div>
          <div>
            <label htmlFor="comprovante" className="rotulo">
              Comprovante de renda
            </label>
            <input
              id="comprovante"
              type="file"
              accept={TIPOS_ACEITOS}
              className="campo text-sm"
              onChange={(e) => setComprovante(e.target.files?.[0] ?? null)}
              required
            />
          </div>
        </div>
      </section>

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex items-center gap-3">
        <button type="submit" className="botao botao-primario" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar solicitação'}
        </button>
        <p className="text-xs text-tinta-fraca">Seus dados são usados apenas para a análise de crédito.</p>
      </div>
    </form>
  );
}
