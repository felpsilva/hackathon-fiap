import type { Metadata } from 'next';
import { GestaoAnalistas } from '@/components/GestaoAnalistas';

export const metadata: Metadata = { title: 'Analistas' };

export default function PaginaAdmin() {
  return <GestaoAnalistas />;
}
