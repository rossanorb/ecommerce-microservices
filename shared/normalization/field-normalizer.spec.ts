import {
  FieldNormalizer,
  InvalidFieldNormalizationException,
} from './field-normalizer';

describe('FieldNormalizer', () => {
  it('normalizes email by trimming, lowercasing and applying NFKC', () => {
    expect(FieldNormalizer.normalizeEmail('  Jane.Doe@Example.COM  ')).toBe(
      'jane.doe@example.com',
    );
    expect(
      FieldNormalizer.normalizeEmail('Ｊａｎｅ＠Ｅｘａｍｐｌｅ．ｃｏｍ'),
    ).toBe('jane@example.com');
  });

  it('normalizes CPF to its digits', () => {
    expect(FieldNormalizer.normalizeCpf('123.456.789-09')).toBe('12345678909');
    expect(FieldNormalizer.normalizeCpf('123 456 789 09')).toBe('12345678909');
  });

  it('normalizes domains and subdomains', () => {
    expect(FieldNormalizer.normalizeDomain('  SubDomain.Example.COM  ')).toBe(
      'subdomain.example.com',
    );
    expect(FieldNormalizer.normalizeDomain('www.domain.com')).toBe(
      'www.domain.com',
    );
    expect(FieldNormalizer.normalizeDomain('domain.com.')).toBe('domain.com');
    expect(FieldNormalizer.normalizeDomain('exämple.com')).toBe(
      'xn--exmple-cua.com',
    );
  });

  it('rejects invalid domains', () => {
    expect(() => FieldNormalizer.normalizeDomain('')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('domain')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('-domain.com')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('domain-.com')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('domain..com')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('not a domain.com')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('https://domain.com')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('domain.c')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeDomain('domain.123')).toThrow(
      InvalidFieldNormalizationException,
    );
  });

  it('rejects invalid email and CPF inputs', () => {
    expect(() => FieldNormalizer.normalizeEmail('not-an-email')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeEmail('   ')).toThrow(
      InvalidFieldNormalizationException,
    );
    expect(() => FieldNormalizer.normalizeCpf('123456')).toThrow(
      InvalidFieldNormalizationException,
    );
  });
});
