import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailError, Mailer } from '@nestjs/mail';
import {
  NonRetryableMessageError,
  OnOutboxMessage,
  type OutboxHandlerContext,
} from '@nestjs/outbox';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
import type { AuthEnv } from '../../../../shared/env';
import { ActivationMail } from './activation.mail';
import {
  ACTIVATION_REQUESTED_TOPIC,
  type ActivationRequestedPayload,
} from './identity.service';

@Injectable()
export class ActivationEmailHandler {
  constructor(
    private readonly mailer: Mailer,
    private readonly cipher: FieldCipher,
    private readonly config: ConfigService<AuthEnv, true>,
  ) {}

  @OnOutboxMessage(ACTIVATION_REQUESTED_TOPIC, {
    consumer: 'identity-activation-email',
  })
  async handle(
    payload: ActivationRequestedPayload,
    ctx: OutboxHandlerContext,
  ): Promise<void> {
    try {
      const token = this.cipher.decrypt(payload.tokenEncrypted);
      const activationUrl = new URL(
        this.config.getOrThrow('ACTIVATION_URL', { infer: true }),
      );
      activationUrl.searchParams.set('token', token);

      await this.mailer.send(ActivationMail, {
        to: { address: payload.email },
        data: { activationUrl: activationUrl.toString() },
        idempotencyKey: ctx.message.id,
        retry: false,
        signal: ctx.signal,
      });
    } catch (error) {
      if (error instanceof MailError && error.permanent) {
        throw new NonRetryableMessageError(error.message, { cause: error });
      }
      throw error;
    }
  }
}
