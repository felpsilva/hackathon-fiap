export enum Papel {
  CLIENTE = 'CLIENTE',
  ANALISTA = 'ANALISTA',
  ADMIN = 'ADMIN',
}

/** Usuário autenticado anexado à requisição pelo JwtAuthGuard. */
export interface UsuarioAutenticado {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
}

export const NOME_COOKIE = 'aprova_ai_token';
