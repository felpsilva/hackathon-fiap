/**
 * Formatação e leitura de valores. Dinheiro trafega sempre em centavos
 * inteiros; nada aqui usa ponto flutuante para fazer conta com dinheiro.
 */

const agruparMilhar = (inteiro: string): string => inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 123456 → "R$ 1.234,56" */
export function formatarCentavos(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined || !Number.isFinite(centavos)) {
    return '—';
  }
  const negativo = centavos < 0;
  const absoluto = Math.abs(Math.trunc(centavos));
  const reais = Math.floor(absoluto / 100);
  const resto = String(absoluto % 100).padStart(2, '0');
  return `${negativo ? '-' : ''}R$ ${agruparMilhar(String(reais))},${resto}`;
}

/**
 * Lê o que a pessoa digitou em reais ("10.000,50", "10000", "R$ 1.234,5") e
 * devolve centavos inteiros, ou null se não for um valor válido. A conversão é
 * feita sobre o texto, sem passar por número fracionário.
 */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = (texto ?? '').replace(/[^\d,]/g, '');
  if (!/^\d+(,\d{0,2})?$/.test(limpo)) {
    return null;
  }
  const [inteiro, fracao = ''] = limpo.split(',');
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, '0'));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** 199 → "1,99%" (pontos-base para percentual, com duas casas). */
export function formatarBps(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) {
    return '—';
  }
  const absoluto = Math.abs(Math.trunc(bps));
  return `${bps < 0 ? '-' : ''}${Math.floor(absoluto / 100)},${String(absoluto % 100).padStart(2, '0')}%`;
}

export const formatarTaxaMensal = (bps: number | null | undefined): string =>
  bps === null || bps === undefined ? '—' : `${formatarBps(bps)} a.m.`;

/** Lê uma taxa digitada em percentual ("2,49") e devolve pontos-base (249). */
export function percentualParaBps(texto: string): number | null {
  const limpo = (texto ?? '').replace(/[^\d,]/g, '');
  if (!/^\d+(,\d{0,2})?$/.test(limpo)) {
    return null;
  }
  const [inteiro, fracao = ''] = limpo.split(',');
  return Number(inteiro) * 100 + Number(fracao.padEnd(2, '0'));
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) {
    return '—';
  }
  return data.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
}

/** 95 → "1 h 35 min"; 2880 → "2 d". */
export function formatarDuracao(minutos: number | null | undefined): string {
  if (minutos === null || minutos === undefined) {
    return '—';
  }
  if (minutos < 60) {
    return `${minutos} min`;
  }
  const horas = Math.floor(minutos / 60);
  if (horas < 24) {
    const resto = minutos % 60;
    return resto ? `${horas} h ${resto} min` : `${horas} h`;
  }
  const dias = Math.floor(horas / 24);
  const horasRestantes = horas % 24;
  return horasRestantes ? `${dias} d ${horasRestantes} h` : `${dias} d`;
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Aplica a máscara 000.000.000-00 enquanto a pessoa digita. */
export function mascaraCpfDigitado(texto: string): string {
  const d = (texto ?? '').replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

/** Mesma validação de dígitos verificadores feita pela API, para avisar antes de enviar. */
export function cpfValido(cpf: string): boolean {
  const n = (cpf ?? '').replace(/\D/g, '');
  if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) {
    return false;
  }
  const digito = (base: string): number => {
    const peso = base.length + 1;
    const soma = base.split('').reduce((total, d, i) => total + Number(d) * (peso - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(n.slice(0, 9)) === Number(n[9]) && digito(n.slice(0, 10)) === Number(n[10]);
}

const ROTULOS_RISCO: Record<string, string> = { BAIXO: 'Baixo', MEDIO: 'Médio', ALTO: 'Alto' };
export const rotuloRisco = (nivel: string | null | undefined): string =>
  nivel ? (ROTULOS_RISCO[nivel] ?? nivel) : 'Não classificado';

const ROTULOS_DOCUMENTO: Record<string, string> = {
  IDENTIDADE: 'Documento de identidade',
  COMPROVANTE_RENDA: 'Comprovante de renda',
  COMPLEMENTAR: 'Documento complementar',
};
export const rotuloDocumento = (tipo: string): string => ROTULOS_DOCUMENTO[tipo] ?? tipo;
