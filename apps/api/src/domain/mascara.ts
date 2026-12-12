import { normalizarCpf } from './cpf';

/** 12345678909 → ***.456.789-** (LGPD: só o miolo fica visível). */
export function mascararCpf(cpf: string | null | undefined): string {
  const n = normalizarCpf(cpf ?? '');
  if (n.length !== 11) {
    return '***.***.***-**';
  }
  return `***.${n.slice(3, 6)}.${n.slice(6, 9)}-**`;
}

const FAIXAS_RENDA: ReadonlyArray<{ ateCentavos: number; rotulo: string }> = [
  { ateCentavos: 200_000, rotulo: 'Até R$ 2 mil' },
  { ateCentavos: 500_000, rotulo: 'De R$ 2 mil a R$ 5 mil' },
  { ateCentavos: 1_000_000, rotulo: 'De R$ 5 mil a R$ 10 mil' },
  { ateCentavos: 2_000_000, rotulo: 'De R$ 10 mil a R$ 20 mil' },
];

/** Substitui a renda exata por uma faixa, para quem não precisa do valor completo. */
export function mascararRenda(rendaCentavos: number): string {
  const faixa = FAIXAS_RENDA.find((f) => rendaCentavos <= f.ateCentavos);
  return faixa ? faixa.rotulo : 'Acima de R$ 20 mil';
}

/** maria.silva@exemplo.com → m***@exemplo.com */
export function mascararEmail(email: string): string {
  const [usuario, dominio] = (email ?? '').split('@');
  if (!usuario || !dominio) {
    return '***';
  }
  return `${usuario[0]}***@${dominio}`;
}
