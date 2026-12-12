'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, mensagemDeErro } from './api';

/** Busca um recurso da API e permite recarregar. `caminho` nulo adia a busca. */
export function useDados<T>(caminho: string | null) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(caminho !== null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (caminho === null) {
      return;
    }
    let ativo = true;
    setCarregando(true);
    api
      .get<T>(caminho)
      .then((resposta) => {
        if (ativo) {
          setDados(resposta);
          setErro(null);
        }
      })
      .catch((falha) => ativo && setErro(mensagemDeErro(falha)))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [caminho, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { dados, erro, carregando, recarregar, setDados };
}
