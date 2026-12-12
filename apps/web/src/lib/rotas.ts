import type { Papel } from './tipos';

export const NOME_COOKIE = 'aprova_ai_token';

export function inicioDoPapel(papel: Papel): string {
  if (papel === 'ADMIN') return '/admin';
  if (papel === 'ANALISTA') return '/analista';
  return '/cliente';
}

/**
 * Lê o papel do token sem verificar a assinatura. Serve só para decidir a
 * navegação; a autorização de verdade é feita pela API a cada requisição.
 */
export function papelDoToken(token: string | undefined | null, agora: number = Date.now()): Papel | null {
  if (!token) {
    return null;
  }
  try {
    const [, corpo] = token.split('.');
    const json = atob(corpo.replace(/-/g, '+').replace(/_/g, '/'));
    const dados = JSON.parse(json) as { papel?: string; exp?: number };
    if (typeof dados.exp === 'number' && dados.exp * 1000 <= agora) {
      return null;
    }
    return dados.papel === 'CLIENTE' || dados.papel === 'ANALISTA' || dados.papel === 'ADMIN' ? dados.papel : null;
  } catch {
    return null;
  }
}

const AREAS: ReadonlyArray<{ prefixo: string; papeis: ReadonlyArray<Papel> }> = [
  { prefixo: '/cliente', papeis: ['CLIENTE'] },
  { prefixo: '/analista', papeis: ['ANALISTA', 'ADMIN'] },
  { prefixo: '/admin', papeis: ['ADMIN'] },
];

const dentroDe = (caminho: string, prefixo: string): boolean => caminho === prefixo || caminho.startsWith(`${prefixo}/`);

/**
 * Decide se a navegação deve ser redirecionada. Devolve o destino ou null
 * quando a página pode ser exibida.
 */
export function decidirRedirecionamento(caminho: string, papel: Papel | null): string | null {
  const area = AREAS.find((a) => dentroDe(caminho, a.prefixo));
  if (area) {
    if (!papel) {
      return `/entrar?destino=${encodeURIComponent(caminho)}`;
    }
    return area.papeis.includes(papel) ? null : inicioDoPapel(papel);
  }
  if (papel && (caminho === '/entrar' || caminho === '/cadastro')) {
    return inicioDoPapel(papel);
  }
  return null;
}

/** Só aceita destinos internos, para evitar redirecionamento aberto. */
export function destinoSeguro(destino: string | null | undefined, papel: Papel): string {
  if (destino && destino.startsWith('/') && !destino.startsWith('//') && !destino.includes('\\')) {
    return decidirRedirecionamento(destino, papel) === null ? destino : inicioDoPapel(papel);
  }
  return inicioDoPapel(papel);
}
