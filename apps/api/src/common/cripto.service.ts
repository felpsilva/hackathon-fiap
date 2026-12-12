import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'crypto';

/**
 * Proteção de dados pessoais em repouso.
 * - cifrar/decifrar: AES-256-GCM com IV aleatório por valor.
 * - hash: HMAC-SHA256 determinístico, usado para garantir unicidade (ex.: CPF)
 *   sem guardar o valor em claro.
 * As duas chaves são derivadas da mesma DATA_ENCRYPTION_KEY.
 */
@Injectable()
export class CriptoService {
  private readonly chaveCifra: Buffer;
  private readonly chaveHash: Buffer;

  constructor(config: ConfigService) {
    const segredo = config.get<string>('DATA_ENCRYPTION_KEY');
    if (!segredo || segredo.length < 32) {
      throw new Error('DATA_ENCRYPTION_KEY deve ter pelo menos 32 caracteres.');
    }
    this.chaveCifra = createHmac('sha256', segredo).update('aprova-ai:cifra').digest();
    this.chaveHash = createHmac('sha256', segredo).update('aprova-ai:hash').digest();
  }

  cifrar(texto: string): string {
    const iv = randomBytes(12);
    const cifra = createCipheriv('aes-256-gcm', this.chaveCifra, iv);
    const dados = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()]);
    return [iv, cifra.getAuthTag(), dados].map((parte) => parte.toString('base64')).join('.');
  }

  decifrar(valor: string): string {
    const [iv, tag, dados] = valor.split('.').map((parte) => Buffer.from(parte, 'base64'));
    const decifra = createDecipheriv('aes-256-gcm', this.chaveCifra, iv);
    decifra.setAuthTag(tag);
    return Buffer.concat([decifra.update(dados), decifra.final()]).toString('utf8');
  }

  hash(texto: string): string {
    return createHmac('sha256', this.chaveHash).update(texto).digest('hex');
  }
}
