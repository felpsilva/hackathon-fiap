import { ErroModalidade, Modalidade, MODALIDADES, obterModalidade, validarLimitesModalidade } from './modalidades';

describe('Modalidades', () => {
  it('oferece as sete modalidades do produto', () => {
    expect(Object.keys(MODALIDADES)).toHaveLength(7);
  });

  it('toda modalidade tem parâmetros inteiros e coerentes', () => {
    for (const config of Object.values(MODALIDADES)) {
      expect(Number.isInteger(config.taxaMensalBps)).toBe(true);
      expect(Number.isInteger(config.valorMinimoCentavos)).toBe(true);
      expect(config.valorMaximoCentavos).toBeGreaterThan(config.valorMinimoCentavos);
      expect(config.prazoMaximo).toBeGreaterThanOrEqual(config.prazoMinimo);
      expect(config.nome).toBeTruthy();
    }
  });

  it('rejeita modalidade desconhecida', () => {
    expect(() => obterModalidade('OUTRA' as Modalidade)).toThrow(ErroModalidade);
  });

  it('aceita valor e prazo nos limites', () => {
    const config = MODALIDADES[Modalidade.EMPRESTIMO_PESSOAL];
    expect(validarLimitesModalidade(config.modalidade, config.valorMinimoCentavos, config.prazoMinimo)).toBe(config);
    expect(validarLimitesModalidade(config.modalidade, config.valorMaximoCentavos, config.prazoMaximo)).toBe(config);
  });

  it('rejeita valor fora da faixa', () => {
    const config = MODALIDADES[Modalidade.EMPRESTIMO_PESSOAL];
    expect(() => validarLimitesModalidade(config.modalidade, config.valorMinimoCentavos - 1, 12)).toThrow(/Valor fora/);
    expect(() => validarLimitesModalidade(config.modalidade, config.valorMaximoCentavos + 1, 12)).toThrow(/Valor fora/);
  });

  it('rejeita prazo fora da faixa', () => {
    const config = MODALIDADES[Modalidade.EMPRESTIMO_PESSOAL];
    expect(() => validarLimitesModalidade(config.modalidade, 1_000_000, config.prazoMinimo - 1)).toThrow(/Prazo fora/);
    expect(() => validarLimitesModalidade(config.modalidade, 1_000_000, config.prazoMaximo + 1)).toThrow(/Prazo fora/);
  });
});
