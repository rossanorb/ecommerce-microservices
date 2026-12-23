import { InvalidFieldNormalizationException } from '../normalization/field-normalizer';
import { FieldHasher, FieldHasherKeyException } from './field-hasher';

describe('FieldHasher', () => {
  const key = Buffer.alloc(32, 1);
  const email = 'Jane.Doe@Example.com';
  const cpf = '123.456.789-09';

  it('rejects keys that are not 32 bytes', () => {
    expect(() => new FieldHasher(Buffer.alloc(16))).toThrow(
      FieldHasherKeyException,
    );
  });

  it('is deterministic and does not expose the input', () => {
    const hasher = new FieldHasher(key);

    const first = hasher.hash('value');
    const second = hasher.hash('value');

    expect(first).toBe(second);
    expect(first).toMatch(/^v1\.[A-Za-z0-9_-]{43}$/);
    expect(first).not.toContain('value');
    expect(Buffer.from(first.slice(3), 'base64url')).toHaveLength(32);
  });

  it('produces different hashes for different inputs and keys', () => {
    const hasher = new FieldHasher(key);
    const otherKeyHasher = new FieldHasher(Buffer.alloc(32, 2));

    expect(hasher.hash('one')).not.toBe(hasher.hash('two'));
    expect(hasher.hash('one')).not.toBe(otherKeyHasher.hash('one'));
  });

  it('normalizes emails before hashing', () => {
    const hasher = new FieldHasher(key);

    const hash = hasher.hashEmail(email);

    expect(hash).toBe(hasher.hashEmail('  jane.doe@example.COM  '));
    expect(hash).not.toBe(hasher.hashEmail('other@example.com'));
  });

  it('normalizes CPF formatting before hashing', () => {
    const hasher = new FieldHasher(key);

    const hash = hasher.hashCpf(cpf);

    expect(hash).toBe(hasher.hashCpf('12345678909'));
    expect(hash).not.toBe(hasher.hashCpf('10987654321'));
  });

  it('keeps CPF and email namespaces apart', () => {
    const hasher = new FieldHasher(key);

    expect(hasher.hash('email:12345678909')).not.toBe(
      hasher.hash('cpf:12345678909'),
    );
    expect(hasher.hashCpf('12345678909')).not.toBe(
      hasher.hashEmail('12345678909@example.com'),
    );
  });

  it('rejects invalid email and CPF inputs', () => {
    const hasher = new FieldHasher(key);

    expect(() => hasher.hashEmail('not-an-email')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => hasher.hashCpf('123456')).toThrow(
      InvalidFieldNormalizationException,
    );
  });
});
