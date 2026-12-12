import type { Metadata } from 'next';
import { NovaSolicitacao } from '@/components/NovaSolicitacao';

export const metadata: Metadata = { title: 'Nova solicitação' };

export default function PaginaNovaSolicitacao() {
  return <NovaSolicitacao />;
}
