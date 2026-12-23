import { createHmac } from 'node:crypto';
import { FieldNormalizer } from '../normalization/field-normalizer';

const ALGORITHM = 'sha256';
const KEY_BYTES = 32;
const VERSION = 'v1';

export class FieldHasherKeyException extends Error {
  constructor() {
    super('Field hasher key must be 32 bytes');
    this.name = 'FieldHasherKeyException';
  }
}

export class FieldHasher {
  private readonly key: Buffer;

  constructor(key: Buffer) {
    if (key.length !== KEY_BYTES) {
      throw new FieldHasherKeyException();
    }
    this.key = Buffer.from(key);
  }

  hash(value: string): string {
    const digest = createHmac(ALGORITHM, this.key)
      .update(value, 'utf8')
      .digest('base64url');
    return `${VERSION}.${digest}`;
  }

  hashEmail(email: string): string {
    return this.hash(`email:${FieldNormalizer.normalizeEmail(email)}`);
  }

  hashActionToken(token: string): string {
    return this.hash(`action-token:${token}`);
  }

  hashCpf(cpf: string): string {
    return this.hash(`cpf:${FieldNormalizer.normalizeCpf(cpf)}`);
  }
}
