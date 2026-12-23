import {
  FieldCipher,
  FieldCipherKeyException,
  FieldDecryptionException,
  InvalidEncryptedPayloadException,
} from './field-cipher';

describe('FieldCipher', () => {
  const key = Buffer.alloc(32, 1);
  const uuid = '7f6f0b9a-1c5d-4d56-9e99-b0e1f5f2b6a1';

  it('rejects keys that are not 32 bytes', () => {
    expect(() => new FieldCipher(Buffer.alloc(16))).toThrow(
      FieldCipherKeyException,
    );
  });

  it('round-trips a value with AES-256-GCM', () => {
    const cipher = new FieldCipher(key);

    const encrypted = cipher.encrypt(uuid);

    expect(encrypted.startsWith('v1.')).toBe(true);
    expect(encrypted).not.toContain(uuid);
    expect(cipher.decrypt(encrypted)).toBe(uuid);
  });

  it('uses a different IV and ciphertext for each call', () => {
    const cipher = new FieldCipher(key);

    const first = cipher.encrypt(uuid);
    const second = cipher.encrypt(uuid);

    expect(first).not.toBe(second);
    expect(cipher.decrypt(first)).toBe(uuid);
    expect(cipher.decrypt(second)).toBe(uuid);
  });

  it('rejects tampered ciphertext', () => {
    const cipher = new FieldCipher(key);
    const parts = cipher.encrypt(uuid).split('.');
    const ciphertext = parts[3];
    parts[3] = (ciphertext[0] === 'A' ? 'B' : 'A') + ciphertext.slice(1);

    expect(() => cipher.decrypt(parts.join('.'))).toThrow(
      FieldDecryptionException,
    );
  });

  it('rejects a payload encrypted with another key', () => {
    const encrypted = new FieldCipher(key).encrypt(uuid);

    expect(() =>
      new FieldCipher(Buffer.alloc(32, 2)).decrypt(encrypted),
    ).toThrow(FieldDecryptionException);
  });

  it.each([
    'v2.aaaa.bbbb.cccc',
    'v1.aaaa.bbbb',
    'v1.$invalid.bbbb.cccc',
    'v1.AAAA.AAAA.AAAA',
  ])('rejects malformed payload %s', (payload) => {
    const cipher = new FieldCipher(key);

    expect(() => cipher.decrypt(payload)).toThrow(
      InvalidEncryptedPayloadException,
    );
  });
});
