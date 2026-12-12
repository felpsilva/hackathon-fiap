import type { Metadata } from 'next';
import { FilaAnalista } from '@/components/FilaAnalista';

export const metadata: Metadata = { title: 'Solicitações' };

export default function PaginaAnalista() {
  return <FilaAnalista />;
}
