import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CLIENTE, simularApi } from '@/test/ajuda';
import { ProvedorSessao, useSessao } from './sessao';

const envolver = ({ children }: { children: ReactNode }) => <ProvedorSessao>{children}</ProvedorSessao>;

describe('sessão', () => {
  it('carrega o usuário autenticado ao abrir', async () => {
    simularApi({ 'GET /auth/me': { corpo: CLIENTE } });
    const { result } = renderHook(() => useSessao(), { wrapper: envolver });
    expect(result.current.carregando).toBe(true);
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(result.current.usuario).toEqual(CLIENTE);
  });

  it('fica sem usuário quando não há sessão', async () => {
    simularApi({ 'GET /auth/me': { status: 401, corpo: { message: 'Autenticação necessária.' } } });
    const { result } = renderHook(() => useSessao(), { wrapper: envolver });
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(result.current.usuario).toBeNull();
  });

  it('entra, cadastra e sai', async () => {
    const chamadas = simularApi({
      'GET /auth/me': { status: 401, corpo: {} },
      'POST /auth/login': { corpo: { accessToken: 't', usuario: CLIENTE } },
      'POST /auth/register': { status: 201, corpo: { accessToken: 't', usuario: { ...CLIENTE, nome: 'Nova' } } },
      'POST /auth/logout': { status: 204 },
    });
    const { result } = renderHook(() => useSessao(), { wrapper: envolver });
    await waitFor(() => expect(result.current.carregando).toBe(false));

    await act(async () => {
      await result.current.entrar('carla@teste.com', 'Senha1234');
    });
    expect(result.current.usuario?.nome).toBe('Carla Cliente');
    expect(chamadas.at(-1)).toMatchObject({ caminho: '/auth/login', corpo: { email: 'carla@teste.com', senha: 'Senha1234' } });

    await act(async () => {
      await result.current.sair();
    });
    expect(result.current.usuario).toBeNull();

    await act(async () => {
      await result.current.cadastrar({ nome: 'Nova', cpf: '529.982.247-25', email: 'n@teste.com', senha: 'Senha1234' });
    });
    expect(result.current.usuario?.nome).toBe('Nova');
  });

  it('sair limpa a sessão mesmo se a chamada falhar', async () => {
    simularApi({ 'GET /auth/me': { corpo: CLIENTE }, 'POST /auth/logout': { status: 500 } });
    const { result } = renderHook(() => useSessao(), { wrapper: envolver });
    await waitFor(() => expect(result.current.usuario).not.toBeNull());
    await act(async () => {
      await result.current.sair();
    });
    expect(result.current.usuario).toBeNull();
  });

  it('exige o provedor', () => {
    const Solto = () => {
      useSessao();
      return null;
    };
    const erro = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Solto />)).toThrow(/ProvedorSessao/);
    erro.mockRestore();
    expect(screen.queryByText('x')).toBeNull();
  });
});
