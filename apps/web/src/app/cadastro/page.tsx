import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormularioAcesso } from '@/components/FormularioAcesso';

export const metadata: Metadata = { title: 'Criar conta' };

export default function PaginaCadastro() {
  return (
    <Suspense>
      <FormularioAcesso modo="cadastro" />
    </Suspense>
  );
}
