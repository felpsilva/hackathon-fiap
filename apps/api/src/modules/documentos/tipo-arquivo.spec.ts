import { detectarTipoArquivo, limparNomeArquivo } from './tipo-arquivo';

describe('Tipo de arquivo', () => {
  it('reconhece PDF, JPEG e PNG pela assinatura', () => {
    expect(detectarTipoArquivo(Buffer.from('%PDF-1.7 conteudo'))).toBe('application/pdf');
    expect(detectarTipoArquivo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('image/jpeg');
    expect(detectarTipoArquivo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))).toBe('image/png');
  });

  it('recusa conteúdo que não é de um tipo aceito, mesmo com outra extensão', () => {
    expect(detectarTipoArquivo(Buffer.from('MZ executavel'))).toBeNull();
    expect(detectarTipoArquivo(Buffer.from('<html></html>'))).toBeNull();
    expect(detectarTipoArquivo(Buffer.from('%PD'))).toBeNull();
  });

  it('recusa arquivo vazio ou ausente', () => {
    expect(detectarTipoArquivo(Buffer.alloc(0))).toBeNull();
    expect(detectarTipoArquivo(undefined)).toBeNull();
    expect(detectarTipoArquivo(null)).toBeNull();
  });

  it('limpa o nome do arquivo', () => {
    expect(limparNomeArquivo('../../etc/passwd')).toBe('passwd');
    expect(limparNomeArquivo('C:\\Users\\maria\\holerite março.pdf')).toBe('holerite março.pdf');
    expect(limparNomeArquivo('a<script>.pdf')).toBe('a_script_.pdf');
    expect(limparNomeArquivo('doc..pdf')).toBe('doc.pdf');
    expect(limparNomeArquivo('')).toBe('arquivo');
    expect(limparNomeArquivo(undefined)).toBe('arquivo');
    expect(limparNomeArquivo('x'.repeat(300)).length).toBe(120);
  });
});
