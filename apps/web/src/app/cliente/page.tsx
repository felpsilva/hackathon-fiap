import type { Metadata } from 'next';
import { ListaCliente } from '@/components/ListaCliente';

export const metadata: Metadata = { title: 'Minhas solicitações' };

export default function PaginaCliente() {
  return <ListaCliente />;
}
