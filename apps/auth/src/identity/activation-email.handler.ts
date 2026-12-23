import { Injectable } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';
import {
  NonRetryableMessageError,
  OnOutboxMessage,
  type OutboxHandlerContext,
} from '@nestjs/outbox';
import { FieldCipher } from '../../../../shared/encryption/field-cipher';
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
      const activationUrl = new URL(`http://${payload.domain}/activate`);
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
