import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Cabecalho } from '@/components/Cabecalho';
import { ProvedorSessao } from '@/lib/sessao';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Aprova Aí — crédito com clareza', template: '%s · Aprova Aí' },
  description: 'Simule, solicite e acompanhe seu pedido de crédito do início à contratação.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function LayoutRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <ProvedorSessao>
          <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-white focus:p-2">
            Pular para o conteúdo
          </a>
          <Cabecalho />
          <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 py-8">
            {children}
          </main>
        </ProvedorSessao>
      </body>
    </html>
  );
}
