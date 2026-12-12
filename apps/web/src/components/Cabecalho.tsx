'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { inicioDoPapel } from '@/lib/rotas';
import { useSessao } from '@/lib/sessao';
import type { Papel } from '@/lib/tipos';

const MENUS: Record<Papel, { href: string; rotulo: string }[]> = {
  CLIENTE: [
    { href: '/cliente', rotulo: 'Minhas solicitações' },
    { href: '/cliente/nova', rotulo: 'Nova solicitação' },
  ],
  ANALISTA: [
    { href: '/analista', rotulo: 'Solicitações' },
    { href: '/analista/dashboard', rotulo: 'Dashboard' },
  ],
  ADMIN: [
    { href: '/admin', rotulo: 'Analistas' },
    { href: '/analista', rotulo: 'Solicitações' },
    { href: '/analista/dashboard', rotulo: 'Dashboard' },
  ],
};

const ROTULOS_PAPEL: Record<Papel, string> = { CLIENTE: 'Cliente', ANALISTA: 'Analista', ADMIN: 'Administrador' };

export function Cabecalho() {
  const { usuario, carregando, sair } = useSessao();
  const router = useRouter();

  const encerrar = async () => {
    await sair();
    router.push('/');
    router.refresh();
  };

  return (
    <header className="border-b border-borda bg-superficie">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={usuario ? inicioDoPapel(usuario.papel) : '/'} className="text-lg font-bold text-marca">
          Aprova Aí
        </Link>
        {usuario && (
          <nav aria-label="Principal" className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            {MENUS[usuario.papel].map((item) => (
              <Link key={item.href} href={item.href} className="text-tinta-suave hover:text-marca">
                {item.rotulo}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3 text-sm">
          {carregando ? null : usuario ? (
            <>
              <span className="text-tinta-suave">
                {usuario.nome} <span className="text-tinta-fraca">· {ROTULOS_PAPEL[usuario.papel]}</span>
              </span>
              <button type="button" className="botao" onClick={encerrar}>
                Sair
              </button>
            </>
          ) : (
            <>
              <Link href="/entrar" className="botao">
                Entrar
              </Link>
              <Link href="/cadastro" className="botao botao-primario">
                Criar conta
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
