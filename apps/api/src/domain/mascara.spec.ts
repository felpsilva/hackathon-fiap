import { mascararCpf, mascararEmail, mascararRenda } from './mascara';

describe('Máscaras LGPD', () => {
  it('mascara o CPF deixando só o miolo', () => {
    expect(mascararCpf('12345678909')).toBe('***.456.789-**');
    expect(mascararCpf('123.456.789-09')).toBe('***.456.789-**');
  });

  it('nunca devolve o CPF quando o valor é inválido ou ausente', () => {
    expect(mascararCpf('123')).toBe('***.***.***-**');
    expect(mascararCpf(null)).toBe('***.***.***-**');
    expect(mascararCpf(undefined)).toBe('***.***.***-**');
  });

  it.each([
    [150_000, 'Até R$ 2 mil'],
    [200_000, 'Até R$ 2 mil'],
    [200_001, 'De R$ 2 mil a R$ 5 mil'],
    [750_000, 'De R$ 5 mil a R$ 10 mil'],
    [1_500_000, 'De R$ 10 mil a R$ 20 mil'],
    [5_000_000, 'Acima de R$ 20 mil'],
  ])('troca a renda %p pela faixa %p', (renda, faixa) => {
    expect(mascararRenda(renda)).toBe(faixa);
  });

  it('mascara o e-mail', () => {
    expect(mascararEmail('maria.silva@exemplo.com')).toBe('m***@exemplo.com');
    expect(mascararEmail('invalido')).toBe('***');
    expect(mascararEmail('')).toBe('***');
  });
});
