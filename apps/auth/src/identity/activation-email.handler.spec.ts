import { MailError, Mailer } from '@nestjs/mail';
import {
  NonRetryableMessageError,
  type OutboxHandlerContext,
} from '@nestjs/outbox';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import { ActivationEmailHandler } from './activation-email.handler';
import { ActivationMail } from './activation.mail';

describe('ActivationEmailHandler', () => {
  const cipher = new FieldCipher(Buffer.alloc(32, 1));
  const token = 'activation-token';
  const cryptoPayload = {
    tenantUserId: 'tenant-user-1',
    email: 'jane@example.com',
    domain: 'shop.example.com',
    tokenEncrypted: cipher.encrypt(token),
  };
  const signal = new AbortController().signal;
  const ctx = {
    message: { id: 'message-1' },
    signal,
  } as OutboxHandlerContext;
  const send = vi.fn();
  const mailer = { send } as unknown as Mailer;

  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue({});
  });

  it('decrypts the token and sends the activation email', async () => {
    const handler = new ActivationEmailHandler(mailer, cipher);

    await handler.handle(cryptoPayload, ctx);

    expect(send).toHaveBeenCalledWith(ActivationMail, {
      to: { address: 'jane@example.com' },
      data: {
        activationUrl:
          'http://shop.example.com/activate?token=activation-token',
      },
      idempotencyKey: 'message-1',
      retry: false,
      signal,
    });
  });

  it('turns permanent mail failures into NonRetryableMessageError', async () => {
    const permanent = new MailError('recipient rejected', {
      permanent: true,
      code: 550,
    });
    send.mockRejectedValue(permanent);
    const handler = new ActivationEmailHandler(mailer, cipher);

    const error = await handler
      .handle(cryptoPayload, ctx)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NonRetryableMessageError);
    expect((error as Error).cause).toBe(permanent);
  });

  it('rethrows transient mail failures for outbox retry', async () => {
    const transient = new MailError('connection dropped', {
      permanent: false,
    });
    send.mockRejectedValue(transient);
    const handler = new ActivationEmailHandler(mailer, cipher);

    await expect(handler.handle(cryptoPayload, ctx)).rejects.toBe(transient);
  });
});
