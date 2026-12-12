import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormularioAcesso } from '@/components/FormularioAcesso';

export const metadata: Metadata = { title: 'Entrar' };

export default function PaginaEntrar() {
  return (
    <Suspense>
      <FormularioAcesso modo="entrar" />
    </Suspense>
  );
}
