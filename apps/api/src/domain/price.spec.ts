import { calcularParcelaPrice, ErroSimulacao, simularPrice } from './price';

describe('Tabela Price', () => {
  it('calcula a parcela fixa de um caso conhecido (R$ 10.000, 2% a.m., 12x = R$ 945,60)', () => {
    expect(calcularParcelaPrice(1_000_000, 200, 12)).toBe(94_560);
  });

  it('com uma única parcela devolve principal mais juros de um mês', () => {
    expect(calcularParcelaPrice(100_000, 100, 1)).toBe(101_000);
  });

  it('com taxa zero divide o valor e arredonda para cima', () => {
    expect(calcularParcelaPrice(100_000, 0, 3)).toBe(33_334);
    expect(calcularParcelaPrice(120_000, 0, 12)).toBe(10_000);
  });

  it('devolve sempre inteiros em centavos', () => {
    for (const [valor, taxa, n] of [
      [123_457, 399, 7],
      [9_999_999, 129, 240],
      [50_001, 599, 24],
    ]) {
      const parcela = calcularParcelaPrice(valor, taxa, n);
      expect(Number.isInteger(parcela)).toBe(true);
      expect(parcela).toBeGreaterThan(0);
    }
  });

  it('não sofre com imprecisão de ponto flutuante em prazos longos', () => {
    // R$ 500.000 a 1,29% a.m. em 240 parcelas; valor exato 676195,74… conferido com aritmética decimal de 60 dígitos
    expect(calcularParcelaPrice(50_000_000, 129, 240)).toBe(676_196);
  });

  it('simula custo total e juros a partir da parcela', () => {
    const resultado = simularPrice(1_000_000, 200, 12);
    expect(resultado).toEqual({
      valorCentavos: 1_000_000,
      parcelas: 12,
      taxaMensalBps: 200,
      parcelaCentavos: 94_560,
      custoTotalCentavos: 1_134_720,
      jurosTotalCentavos: 134_720,
    });
  });

  it('o custo total nunca fica abaixo do valor emprestado', () => {
    const resultado = simularPrice(100_000, 0, 3);
    expect(resultado.custoTotalCentavos).toBeGreaterThanOrEqual(100_000);
    expect(resultado.jurosTotalCentavos).toBe(2);
  });

  it.each([
    [0, 200, 12],
    [-100, 200, 12],
    [1000.5, 200, 12],
    [100_000, -1, 12],
    [100_000, 1.5, 12],
    [100_000, 200, 0],
    [100_000, 200, 2.5],
    [Number.NaN, 200, 12],
  ])('rejeita entrada inválida (%p, %p, %p)', (valor, taxa, n) => {
    expect(() => calcularParcelaPrice(valor, taxa, n)).toThrow(ErroSimulacao);
  });
});
