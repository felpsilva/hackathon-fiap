/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { config, proxy } from './proxy';

const token = (papel: string) => `x.${Buffer.from(JSON.stringify({ papel })).toString('base64url')}.y`;
const pedir = (caminho: string, papel?: string) =>
  proxy(
    new NextRequest(`http://localhost:3000${caminho}`, {
      headers: papel ? { cookie: `aprova_ai_token=${token(papel)}` } : {},
    }),
  );

describe('proxy de rotas', () => {
  it('redireciona visitante para o login', () => {
    const resposta = pedir('/cliente/nova');
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get('location')).toBe('http://localhost:3000/entrar?destino=%2Fcliente%2Fnova');
  });

  it('deixa o cliente passar na própria área', () => {
    const resposta = pedir('/cliente', 'CLIENTE');
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get('location')).toBeNull();
  });

  it('redireciona o cliente que tenta entrar na área do analista', () => {
    expect(pedir('/analista', 'CLIENTE').headers.get('location')).toBe('http://localhost:3000/cliente');
  });

  it('cobre as áreas protegidas e as telas de acesso', () => {
    expect(config.matcher).toEqual(['/cliente/:path*', '/analista/:path*', '/admin/:path*', '/entrar', '/cadastro']);
  });
});
