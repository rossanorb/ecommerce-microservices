import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const VERSION = 'v1';

export class FieldCipherKeyException extends Error {
  constructor() {
    super('Field cipher key must be 32 bytes');
    this.name = 'FieldCipherKeyException';
  }
}

export class InvalidEncryptedPayloadException extends Error {
  constructor() {
    super('Invalid encrypted field payload');
    this.name = 'InvalidEncryptedPayloadException';
  }
}

export class FieldDecryptionException extends Error {
  constructor(options?: ErrorOptions) {
    super('Failed to decrypt field value', options);
    this.name = 'FieldDecryptionException';
  }
}

function decodeBase64Url(value: string): Buffer {
  if (!/^[A-Za-z0-9_-]*$/.test(value) || value.length % 4 === 1) {
    throw new InvalidEncryptedPayloadException();
  }
  return Buffer.from(value, 'base64url');
}

export class FieldCipher {
  private readonly key: Buffer;

  constructor(key: Buffer) {
    if (key.length !== KEY_BYTES) {
      throw new FieldCipherKeyException();
    }
    this.key = Buffer.from(key);
  }

  encrypt(value: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_BYTES,
    });
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return [
      VERSION,
      iv.toString('base64url'),
      authTag.toString('base64url'),
      encrypted.toString('base64url'),
    ].join('.');
  }

  decrypt(payload: string): string {
    const parts = payload.split('.');
    if (parts.length !== 4 || parts[0] !== VERSION) {
      throw new InvalidEncryptedPayloadException();
    }

    const iv = decodeBase64Url(parts[1]);
    const authTag = decodeBase64Url(parts[2]);
    const encrypted = decodeBase64Url(parts[3]);

    if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
      throw new InvalidEncryptedPayloadException();
    }

    try {
      const decipher = createDecipheriv(ALGORITHM, this.key, iv, {
        authTagLength: AUTH_TAG_BYTES,
      });
      decipher.setAuthTag(authTag);
      return Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]).toString('utf8');
    } catch (error) {
      throw new FieldDecryptionException({ cause: error });
    }
  }
}
