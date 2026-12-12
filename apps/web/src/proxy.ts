import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { decidirRedirecionamento, NOME_COOKIE, papelDoToken } from './lib/rotas';

/** Direciona cada perfil para a sua área. A API continua sendo quem autoriza de fato. */
export function proxy(request: NextRequest) {
  const papel = papelDoToken(request.cookies.get(NOME_COOKIE)?.value);
  const destino = decidirRedirecionamento(request.nextUrl.pathname, papel);
  return destino ? NextResponse.redirect(new URL(destino, request.url)) : NextResponse.next();
}

export const config = {
  matcher: ['/cliente/:path*', '/analista/:path*', '/admin/:path*', '/entrar', '/cadastro'],
};
