import { ConfigService } from '@nestjs/config';
import { CriptoService } from './cripto.service';

const criar = (chave?: string) => new CriptoService({ get: () => chave } as unknown as ConfigService);
const CHAVE = 'chave-de-teste-com-mais-de-32-caracteres!!';

describe('CriptoService', () => {
  it('exige chave com pelo menos 32 caracteres', () => {
    expect(() => criar(undefined)).toThrow(/DATA_ENCRYPTION_KEY/);
    expect(() => criar('curta')).toThrow(/DATA_ENCRYPTION_KEY/);
  });

  it('cifra e decifra sem expor o valor', () => {
    const cripto = criar(CHAVE);
    const cifrado = cripto.cifrar('52998224725');
    expect(cifrado).not.toContain('52998224725');
    expect(cripto.decifrar(cifrado)).toBe('52998224725');
  });

  it('gera cifras diferentes para o mesmo valor (IV aleatório)', () => {
    const cripto = criar(CHAVE);
    expect(cripto.cifrar('52998224725')).not.toBe(cripto.cifrar('52998224725'));
  });

  it('detecta adulteração do valor cifrado', () => {
    const cripto = criar(CHAVE);
    const [iv, tag, dados] = cripto.cifrar('52998224725').split('.');
    const adulterado = [iv, tag, Buffer.from('outro-conteudo').toString('base64')].join('.');
    expect(dados).toBeTruthy();
    expect(() => cripto.decifrar(adulterado)).toThrow();
  });

  it('não decifra com outra chave', () => {
    const cifrado = criar(CHAVE).cifrar('52998224725');
    expect(() => criar('outra-chave-de-teste-com-mais-de-32-chars').decifrar(cifrado)).toThrow();
  });

  it('gera hash determinístico e dependente da chave', () => {
    const cripto = criar(CHAVE);
    expect(cripto.hash('52998224725')).toBe(cripto.hash('52998224725'));
    expect(cripto.hash('52998224725')).not.toBe(cripto.hash('12345678909'));
    expect(cripto.hash('52998224725')).not.toBe(criar('outra-chave-de-teste-com-mais-de-32-chars').hash('52998224725'));
    expect(cripto.hash('52998224725')).toMatch(/^[0-9a-f]{64}$/);
  });
});
