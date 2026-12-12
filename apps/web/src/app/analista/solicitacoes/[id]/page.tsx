import type { Metadata } from 'next';
import { DetalheSolicitacao } from '@/components/DetalheSolicitacao';

export const metadata: Metadata = { title: 'Solicitação' };

export default async function PaginaSolicitacao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ anexos?: string }>;
}) {
  const { id } = await params;
  const { anexos } = await searchParams;
  return <DetalheSolicitacao id={id} anexosPendentes={anexos === 'pendentes'} />;
}
