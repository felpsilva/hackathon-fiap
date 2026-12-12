'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, mensagemDeErro } from './api';
import { formatarCentavos, reaisParaCentavos } from './formato';
import type { Modalidade, Simulacao } from './tipos';

export interface EntradaSimulacao {
  modalidade: string;
  valor: string;
  parcelas: string;
  renda: string;
}

/** Valida a entrada contra os limites da modalidade. Devolve o primeiro problema ou null. */
export function validarEntrada(config: Modalidade | undefined, entrada: EntradaSimulacao): string | null {
  if (!config) {
    return 'Escolha a modalidade.';
  }
  const valor = reaisParaCentavos(entrada.valor);
  if (valor === null || valor <= 0) {
    return 'Informe o valor desejado.';
  }
  if (valor < config.valorMinimoCentavos || valor > config.valorMaximoCentavos) {
    return `Para ${config.nome}, o valor vai de ${formatarCentavos(config.valorMinimoCentavos)} a ${formatarCentavos(config.valorMaximoCentavos)}.`;
  }
  const parcelas = Number(entrada.parcelas);
  if (!Number.isInteger(parcelas) || parcelas < config.prazoMinimo || parcelas > config.prazoMaximo) {
    return `Para ${config.nome}, o prazo vai de ${config.prazoMinimo} a ${config.prazoMaximo} parcelas.`;
  }
  if (entrada.renda.trim() && !reaisParaCentavos(entrada.renda)) {
    return 'Informe a renda mensal em reais.';
  }
  return null;
}

/**
 * Carrega as modalidades e mantém a simulação em dia com o que foi digitado.
 * O cálculo é sempre feito pela API (Tabela Price em aritmética decimal).
 */
export function useSimulacao(entrada: EntradaSimulacao, atraso = 350) {
  const [modalidades, setModalidades] = useState<Modalidade[]>([]);
  const [resultado, setResultado] = useState<Simulacao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [calculando, setCalculando] = useState(false);

  useEffect(() => {
    let ativo = true;
    api
      .get<Modalidade[]>('/modalidades')
      .then((lista) => ativo && setModalidades(lista))
      .catch((falha) => ativo && setErro(mensagemDeErro(falha)));
    return () => {
      ativo = false;
    };
  }, []);

  const config = useMemo(
    () => modalidades.find((m) => m.modalidade === entrada.modalidade),
    [modalidades, entrada.modalidade],
  );
  const problema = modalidades.length > 0 ? validarEntrada(config, entrada) : null;

  useEffect(() => {
    if (modalidades.length === 0 || problema) {
      setResultado(null);
      return;
    }
    let ativo = true;
    setCalculando(true);
    const temporizador = setTimeout(() => {
      const renda = reaisParaCentavos(entrada.renda);
      api
        .post<Simulacao>('/simulacoes', {
          modalidade: entrada.modalidade,
          valorCentavos: reaisParaCentavos(entrada.valor),
          parcelas: Number(entrada.parcelas),
          ...(renda ? { rendaMensalCentavos: renda } : {}),
        })
        .then((simulacao) => {
          if (ativo) {
            setResultado(simulacao);
            setErro(null);
          }
        })
        .catch((falha) => {
          if (ativo) {
            setResultado(null);
            setErro(mensagemDeErro(falha));
          }
        })
        .finally(() => ativo && setCalculando(false));
    }, atraso);
    return () => {
      ativo = false;
      clearTimeout(temporizador);
    };
  }, [modalidades.length, problema, entrada.modalidade, entrada.valor, entrada.parcelas, entrada.renda, atraso]);

  return { modalidades, config, resultado, problema, erro, calculando };
}
