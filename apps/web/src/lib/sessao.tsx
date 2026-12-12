'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Usuario } from './tipos';

interface Sessao {
  usuario: Usuario | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<Usuario>;
  cadastrar: (dados: { nome: string; cpf: string; email: string; senha: string }) => Promise<Usuario>;
  sair: () => Promise<void>;
}

const Contexto = createContext<Sessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    api
      .get<Usuario>('/auth/me')
      .then((perfil) => ativo && setUsuario(perfil))
      .catch(() => ativo && setUsuario(null))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    const sessao = await api.post<{ usuario: Usuario }>('/auth/login', { email, senha });
    setUsuario(sessao.usuario);
    return sessao.usuario;
  }, []);

  const cadastrar = useCallback(async (dados: { nome: string; cpf: string; email: string; senha: string }) => {
    const sessao = await api.post<{ usuario: Usuario }>('/auth/register', dados);
    setUsuario(sessao.usuario);
    return sessao.usuario;
  }, []);

  const sair = useCallback(async () => {
    await api.post<void>('/auth/logout').catch(() => undefined);
    setUsuario(null);
  }, []);

  const valor = useMemo(
    () => ({ usuario, carregando, entrar, cadastrar, sair }),
    [usuario, carregando, entrar, cadastrar, sair],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto);
  if (!sessao) {
    throw new Error('useSessao deve ser usado dentro de ProvedorSessao.');
  }
  return sessao;
}
