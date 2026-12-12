/** Tipos de arquivo aceitos como comprovante, identificados pela assinatura (magic bytes). */
export type TipoArquivo = 'application/pdf' | 'image/jpeg' | 'image/png';

export const TAMANHO_MAXIMO_BYTES = 5 * 1024 * 1024;

const ASSINATURAS: ReadonlyArray<{ tipo: TipoArquivo; bytes: number[] }> = [
  { tipo: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { tipo: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { tipo: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

/** Descobre o tipo real pelo conteúdo, ignorando extensão e Content-Type informados. */
export function detectarTipoArquivo(conteudo: Buffer | undefined | null): TipoArquivo | null {
  if (!conteudo || conteudo.length === 0) {
    return null;
  }
  const encontrada = ASSINATURAS.find(
    (assinatura) =>
      conteudo.length >= assinatura.bytes.length && assinatura.bytes.every((byte, i) => conteudo[i] === byte),
  );
  return encontrada ? encontrada.tipo : null;
}

/** Remove caminho e caracteres de controle do nome enviado pelo cliente. */
export function limparNomeArquivo(nome: string | undefined | null): string {
  const base = (nome ?? '').split(/[\\/]/).pop() ?? '';
  const limpo = base
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .replace(/\.{2,}/g, '.')
    .trim()
    .slice(0, 120);
  return limpo || 'arquivo';
}
