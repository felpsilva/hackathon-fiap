/** Remove tudo que não é dígito. */
export function normalizarCpf(cpf: string): string {
  return (cpf ?? '').replace(/\D/g, '');
}

function digitoVerificador(digitos: string): number {
  const pesoInicial = digitos.length + 1;
  const soma = digitos
    .split('')
    .reduce((acumulado, digito, indice) => acumulado + Number(digito) * (pesoInicial - indice), 0);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/** Valida tamanho, sequências repetidas e os dois dígitos verificadores. */
export function validarCpf(cpf: string): boolean {
  const numeros = normalizarCpf(cpf);
  if (numeros.length !== 11 || /^(\d)\1{10}$/.test(numeros)) {
    return false;
  }
  const primeiro = digitoVerificador(numeros.slice(0, 9));
  const segundo = digitoVerificador(numeros.slice(0, 10));
  return primeiro === Number(numeros[9]) && segundo === Number(numeros[10]);
}

/** 12345678909 → 123.456.789-09 */
export function formatarCpf(cpf: string): string {
  const n = normalizarCpf(cpf);
  if (n.length !== 11) {
    return cpf;
  }
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
}
