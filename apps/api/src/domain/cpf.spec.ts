import { formatarCpf, normalizarCpf, validarCpf } from './cpf';

describe('CPF', () => {
  it.each(['529.982.247-25', '52998224725', '123.456.789-09', '111.444.777-35'])('aceita CPF válido %s', (cpf) => {
    expect(validarCpf(cpf)).toBe(true);
  });

  it.each([
    '529.982.247-26', // segundo dígito errado
    '529.982.247-15', // primeiro dígito errado
    '111.111.111-11', // sequência repetida
    '000.000.000-00',
    '1234567890', // curto
    '123456789012', // longo
    '',
    'abc',
  ])('rejeita CPF inválido %p', (cpf) => {
    expect(validarCpf(cpf)).toBe(false);
  });

  it('aceita outro CPF válido com dígitos verificadores distintos', () => {
    expect(validarCpf('862.883.667-57')).toBe(true);
  });

  it('normaliza removendo pontuação', () => {
    expect(normalizarCpf(' 529.982.247-25 ')).toBe('52998224725');
    expect(normalizarCpf(undefined as unknown as string)).toBe('');
  });

  it('formata com pontuação', () => {
    expect(formatarCpf('52998224725')).toBe('529.982.247-25');
    expect(formatarCpf('123')).toBe('123');
  });
});
