import { MODALIDADES } from '@/test/ajuda';
import { validarEntrada } from './useSimulacao';

const config = MODALIDADES[0];
const base = { modalidade: 'EMPRESTIMO_PESSOAL', valor: '10.000,00', parcelas: '12', renda: '' };

describe('validarEntrada', () => {
  it('aceita entrada dentro dos limites', () => {
    expect(validarEntrada(config, base)).toBeNull();
    expect(validarEntrada(config, { ...base, renda: '5.000,00' })).toBeNull();
  });

  it('pede a modalidade', () => {
    expect(validarEntrada(undefined, base)).toBe('Escolha a modalidade.');
  });

  it('pede o valor', () => {
    expect(validarEntrada(config, { ...base, valor: '' })).toBe('Informe o valor desejado.');
    expect(validarEntrada(config, { ...base, valor: '0' })).toBe('Informe o valor desejado.');
  });

  it('explica os limites de valor e prazo da modalidade', () => {
    expect(validarEntrada(config, { ...base, valor: '100,00' })).toBe(
      'Para Empréstimo pessoal, o valor vai de R$ 500,00 a R$ 50.000,00.',
    );
    expect(validarEntrada(config, { ...base, valor: '90.000,00' })).toMatch(/o valor vai de/);
    expect(validarEntrada(config, { ...base, parcelas: '2' })).toBe('Para Empréstimo pessoal, o prazo vai de 3 a 48 parcelas.');
    expect(validarEntrada(config, { ...base, parcelas: '60' })).toMatch(/o prazo vai de/);
    expect(validarEntrada(config, { ...base, parcelas: '12.5' })).toMatch(/o prazo vai de/);
    expect(validarEntrada(config, { ...base, parcelas: '' })).toMatch(/o prazo vai de/);
  });

  it('recusa renda ilegível', () => {
    expect(validarEntrada(config, { ...base, renda: 'abc' })).toBe('Informe a renda mensal em reais.');
  });
});
