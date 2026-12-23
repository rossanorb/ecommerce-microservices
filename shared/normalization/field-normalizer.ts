import { domainToASCII } from 'node:url';

const CPF_DIGITS = 11;
const MAX_DOMAIN_LENGTH = 253;
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DOMAIN_TLD_REGEX = /^[a-z]{2,63}$/;

export class InvalidFieldNormalizationException extends Error {
  constructor(message = 'Invalid field value') {
    super(message);
    this.name = 'InvalidFieldNormalizationException';
  }
}

export class FieldNormalizer {
  private constructor() {}

  static normalizeEmail(email: string): string {
    const normalized = email.normalize('NFKC').trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      throw new InvalidFieldNormalizationException('Invalid email');
    }
    return normalized;
  }

  static normalizeCpf(cpf: string): string {
    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== CPF_DIGITS) {
      throw new InvalidFieldNormalizationException('Invalid CPF');
    }
    return digits;
  }

  static normalizeDomain(domain: string): string {
    const trimmed = domain.normalize('NFKC').trim().toLowerCase();
    const withoutTrailingDot = trimmed.endsWith('.')
      ? trimmed.slice(0, -1)
      : trimmed;
    const normalized = domainToASCII(withoutTrailingDot);
    if (
      !normalized ||
      normalized.length > MAX_DOMAIN_LENGTH ||
      normalized.includes('..')
    ) {
      throw new InvalidFieldNormalizationException('Invalid domain');
    }

    const labels = normalized.split('.');
    if (
      labels.length < 2 ||
      labels.some((label) => !DOMAIN_LABEL_REGEX.test(label)) ||
      !DOMAIN_TLD_REGEX.test(labels[labels.length - 1])
    ) {
      throw new InvalidFieldNormalizationException('Invalid domain');
    }

    return normalized;
  }
}
