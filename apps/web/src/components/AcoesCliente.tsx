'use client';

import { api } from '@/lib/api';
import { formatarDataHora } from '@/lib/formato';
import type { Solicitacao } from '@/lib/tipos';
import { Alerta } from './Basicos';
import { FormularioAcao } from './FormularioAcao';

export function AcoesCliente({ solicitacao, aoAtualizar }: { solicitacao: Solicitacao; aoAtualizar: (s: Solicitacao) => void }) {
  const agir = (acao: string, corpo: object = {}) =>
    api.post<Solicitacao>(`/solicitacoes/${solicitacao.id}/${acao}`, corpo).then(aoAtualizar);
  const { status } = solicitacao;

  if (solicitacao.estadoFinal) {
    return null;
  }

  return (
    <section className="cartao space-y-3" aria-labelledby="titulo-acoes">
      <h2 id="titulo-acoes" className="titulo-secao">
        O que você pode fazer
      </h2>
      {status === 'PENDENTE_DOCUMENTACAO' && (
        <Alerta tipo="aviso">
          O analista pediu documentação complementar. Anexe os arquivos na seção Documentos e depois responda à pendência.
        </Alerta>
      )}
      {status === 'APROVADA' && solicitacao.proposta && (
        <Alerta tipo="sucesso">
          Sua proposta foi aprovada e vale até {formatarDataHora(solicitacao.proposta.expiraEm)}. Depois disso ela é
          cancelada automaticamente.
        </Alerta>
      )}
      <div className="flex flex-wrap gap-3">
        {status === 'PENDENTE_DOCUMENTACAO' && (
          <FormularioAcao
            acao="Responder pendência"
            estilo="primario"
            rotuloTexto="O que você enviou ou quer esclarecer"
            textoObrigatorio
            aoConfirmar={(observacao) => agir('responder-pendencia', { observacao })}
          />
        )}
        {status === 'APROVADA' && (
          <>
            <FormularioAcao acao="Aceitar proposta" estilo="primario" aoConfirmar={() => agir('aceitar')} />
            <FormularioAcao
              acao="Recusar proposta"
              estilo="perigo"
              rotuloTexto="Motivo da recusa"
              textoObrigatorio
              aoConfirmar={(observacao) => agir('recusar', { observacao })}
            />
          </>
        )}
        {status !== 'APROVADA' && (
          <FormularioAcao
            acao="Cancelar solicitação"
            estilo="perigo"
            rotuloTexto="Motivo do cancelamento"
            textoObrigatorio
            aoConfirmar={(observacao) => agir('cancelar', { observacao })}
          />
        )}
      </div>
    </section>
  );
}
