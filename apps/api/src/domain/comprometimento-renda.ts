import Decimal from 'decimal.js';

/** Limite de comprometimento de renda: a parcela não deve passar de 30% da renda mensal. */
export const LIMITE_COMPROMETIMENTO_BPS = 3000;

export interface Comprometimento {
  /** Parcela ÷ renda, em pontos-base (3000 = 30%). */
  comprometimentoBps: number;
  acimaDoLimite: boolean;
}

export class ErroComprometimento extends Error {}

/**
 * Calcula quanto da renda mensal a parcela compromete. Ultrapassar o limite
 * NÃO bloqueia a solicitação: apenas a sinaliza para o analista.
 * A comparação com o limite é feita em inteiros, sem arredondamento.
 */
export function calcularComprometimento(
  parcelaCentavos: number,
  rendaMensalCentavos: number,
): Comprometimento {
  if (!Number.isSafeInteger(parcelaCentavos) || parcelaCentavos < 0) {
    throw new ErroComprometimento('A parcela deve ser um inteiro não negativo em centavos.');
  }
  if (!Number.isSafeInteger(rendaMensalCentavos) || rendaMensalCentavos <= 0) {
    throw new ErroComprometimento('A renda mensal deve ser um inteiro positivo em centavos.');
  }
  const comprometimentoBps = new Decimal(parcelaCentavos)
    .mul(10_000)
    .div(rendaMensalCentavos)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();
  const acimaDoLimite =
    BigInt(parcelaCentavos) * 10_000n > BigInt(rendaMensalCentavos) * BigInt(LIMITE_COMPROMETIMENTO_BPS);
  return { comprometimentoBps, acimaDoLimite };
}
