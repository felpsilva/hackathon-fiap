import { calcularComprometimento, ErroComprometimento, LIMITE_COMPROMETIMENTO_BPS } from './comprometimento-renda';

describe('Comprometimento de renda', () => {
  it('o limite é 30%', () => {
    expect(LIMITE_COMPROMETIMENTO_BPS).toBe(3000);
  });

  it('exatamente 30% não ultrapassa o limite', () => {
    expect(calcularComprometimento(150_000, 500_000)).toEqual({ comprometimentoBps: 3000, acimaDoLimite: false });
  });

  it('um centavo acima de 30% já sinaliza', () => {
    const resultado = calcularComprometimento(150_001, 500_000);
    expect(resultado.acimaDoLimite).toBe(true);
    expect(resultado.comprometimentoBps).toBe(3000);
  });

  it('abaixo do limite não sinaliza', () => {
    expect(calcularComprometimento(94_560, 500_000)).toEqual({ comprometimentoBps: 1891, acimaDoLimite: false });
  });

  it('parcela maior que a renda passa de 100%', () => {
    expect(calcularComprometimento(600_000, 500_000)).toEqual({ comprometimentoBps: 12_000, acimaDoLimite: true });
  });

  it('aceita parcela zero', () => {
    expect(calcularComprometimento(0, 100_000)).toEqual({ comprometimentoBps: 0, acimaDoLimite: false });
  });

  it.each([
    [100, 0],
    [100, -1],
    [-1, 100],
    [10.5, 100],
    [100, 10.5],
  ])('rejeita entrada inválida (%p, %p)', (parcela, renda) => {
    expect(() => calcularComprometimento(parcela, renda)).toThrow(ErroComprometimento);
  });
});
