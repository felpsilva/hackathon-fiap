import {
  cpfValido,
  formatarBps,
  formatarCentavos,
  formatarData,
  formatarDataHora,
  formatarDuracao,
  formatarTamanho,
  formatarTaxaMensal,
  mascaraCpfDigitado,
  percentualParaBps,
  reaisParaCentavos,
  rotuloDocumento,
  rotuloRisco,
} from './formato';

describe('formatação de dinheiro', () => {
  it.each([
    [0, 'R$ 0,00'],
    [5, 'R$ 0,05'],
    [123_456, 'R$ 1.234,56'],
    [100_000_000, 'R$ 1.000.000,00'],
    [-150, '-R$ 1,50'],
  ])('formata %p centavos como %p', (centavos, texto) => {
    expect(formatarCentavos(centavos)).toBe(texto);
  });

  it('mostra travessão para valor ausente', () => {
    expect(formatarCentavos(null)).toBe('—');
    expect(formatarCentavos(undefined)).toBe('—');
    expect(formatarCentavos(Number.NaN)).toBe('—');
  });

  it.each([
    ['10.000,50', 1_000_050],
    ['10000', 1_000_000],
    ['R$ 1.234,5', 123_450],
    ['0,07', 7],
    ['19,99', 1999],
    ['1.000.000,00', 100_000_000],
    ['5,', 500],
  ])('lê %p como %p centavos, sem erro de ponto flutuante', (texto, centavos) => {
    expect(reaisParaCentavos(texto)).toBe(centavos);
  });

  it.each(['', 'abc', '10,999', ',50', '1,2,3'])('recusa %p', (texto) => {
    expect(reaisParaCentavos(texto)).toBeNull();
  });

  it('recusa valor grande demais para ser inteiro seguro', () => {
    expect(reaisParaCentavos('99999999999999999999')).toBeNull();
  });
});

describe('taxas e percentuais', () => {
  it('formata pontos-base', () => {
    expect(formatarBps(199)).toBe('1,99%');
    expect(formatarBps(3000)).toBe('30,00%');
    expect(formatarBps(5)).toBe('0,05%');
    expect(formatarBps(-250)).toBe('-2,50%');
    expect(formatarBps(null)).toBe('—');
    expect(formatarTaxaMensal(249)).toBe('2,49% a.m.');
    expect(formatarTaxaMensal(null)).toBe('—');
  });

  it('lê percentual digitado em pontos-base', () => {
    expect(percentualParaBps('2,49')).toBe(249);
    expect(percentualParaBps('2')).toBe(200);
    expect(percentualParaBps('0,5')).toBe(50);
    expect(percentualParaBps('abc')).toBeNull();
    expect(percentualParaBps('2,499')).toBeNull();
  });
});

describe('datas, duração e tamanho', () => {
  it('formata datas no fuso de São Paulo', () => {
    expect(formatarData('2026-12-01T13:00:00.000Z')).toBe('01/12/2026');
    expect(formatarDataHora('2026-12-01T13:00:00.000Z')).toMatch(/01\/12\/2026.*10:00/);
  });

  it('mostra travessão para data ausente ou inválida', () => {
    for (const valor of [null, undefined, '', 'nao-e-data']) {
      expect(formatarData(valor)).toBe('—');
      expect(formatarDataHora(valor)).toBe('—');
    }
  });

  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [60, '1 h'],
    [95, '1 h 35 min'],
    [1440, '1 d'],
    [1500, '1 d 1 h'],
    [null, '—'],
  ])('formata %p minutos como %p', (minutos, texto) => {
    expect(formatarDuracao(minutos as number | null)).toBe(texto);
  });

  it('formata tamanho de arquivo', () => {
    expect(formatarTamanho(512)).toBe('512 B');
    expect(formatarTamanho(2048)).toBe('2 KB');
    expect(formatarTamanho(1_572_864)).toBe('1,5 MB');
  });
});

describe('CPF e rótulos', () => {
  it('aplica a máscara enquanto digita', () => {
    expect(mascaraCpfDigitado('529')).toBe('529');
    expect(mascaraCpfDigitado('5299')).toBe('529.9');
    expect(mascaraCpfDigitado('5299822')).toBe('529.982.2');
    expect(mascaraCpfDigitado('52998224725')).toBe('529.982.247-25');
    expect(mascaraCpfDigitado('529982247259999')).toBe('529.982.247-25');
    expect(mascaraCpfDigitado('abc')).toBe('');
  });

  it('valida os dígitos verificadores', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('529.982.247-26')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('123')).toBe(false);
  });

  it('traduz risco e tipo de documento', () => {
    expect(rotuloRisco('MEDIO')).toBe('Médio');
    expect(rotuloRisco(null)).toBe('Não classificado');
    expect(rotuloRisco('OUTRO')).toBe('OUTRO');
    expect(rotuloDocumento('COMPROVANTE_RENDA')).toBe('Comprovante de renda');
    expect(rotuloDocumento('X')).toBe('X');
  });
});
