import Decimal from 'decimal.js';

/**
 * Cálculo de parcelas fixas pela Tabela Price.
 *
 * Todos os valores monetários entram e saem como inteiros em centavos e a taxa
 * como pontos-base ao mês (199 = 1,99% a.m.). O cálculo intermediário usa
 * decimal.js; nenhum número de ponto flutuante participa do resultado.
 */
export class ErroSimulacao extends Error {}

export interface ResultadoSimulacao {
  valorCentavos: number;
  parcelas: number;
  taxaMensalBps: number;
  parcelaCentavos: number;
  custoTotalCentavos: number;
  jurosTotalCentavos: number;
}

const BPS = new Decimal(10_000);

function exigirInteiro(valor: number, nome: string, minimo: number): void {
  if (!Number.isSafeInteger(valor) || valor < minimo) {
    throw new ErroSimulacao(`${nome} deve ser um número inteiro maior ou igual a ${minimo}.`);
  }
}

/**
 * PMT = PV · i / (1 − (1 + i)^−n), arredondado ao centavo (meio para cima).
 * Com taxa zero a parcela é PV / n, arredondada para cima para que o total
 * nunca fique abaixo do valor emprestado.
 */
export function calcularParcelaPrice(
  valorCentavos: number,
  taxaMensalBps: number,
  parcelas: number,
): number {
  exigirInteiro(valorCentavos, 'O valor', 1);
  exigirInteiro(taxaMensalBps, 'A taxa', 0);
  exigirInteiro(parcelas, 'O número de parcelas', 1);

  const pv = new Decimal(valorCentavos);
  if (taxaMensalBps === 0) {
    return pv.div(parcelas).toDecimalPlaces(0, Decimal.ROUND_CEIL).toNumber();
  }
  const i = new Decimal(taxaMensalBps).div(BPS);
  const fator = new Decimal(1).minus(new Decimal(1).plus(i).pow(-parcelas));
  return pv.mul(i).div(fator).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function simularPrice(
  valorCentavos: number,
  taxaMensalBps: number,
  parcelas: number,
): ResultadoSimulacao {
  const parcelaCentavos = calcularParcelaPrice(valorCentavos, taxaMensalBps, parcelas);
  const custoTotalCentavos = parcelaCentavos * parcelas;
  return {
    valorCentavos,
    parcelas,
    taxaMensalBps,
    parcelaCentavos,
    custoTotalCentavos,
    jurosTotalCentavos: custoTotalCentavos - valorCentavos,
  };
}
