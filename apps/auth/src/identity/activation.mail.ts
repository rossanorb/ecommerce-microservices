import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';

export interface ActivationMailData {
  activationUrl: string;
}

@Injectable()
export class ActivationMail implements Mailable<ActivationMailData> {
  render(data: ActivationMailData) {
    return {
      subject: 'Ative sua conta',
      html: html`
        <p>Olá,</p>
        <p>
          Recebemos seu cadastro. Clique no link abaixo para ativar sua conta:
        </p>
        <p><a href="${data.activationUrl}">Ativar minha conta</a></p>
        <p>Se você não solicitou este cadastro, ignore este e-mail.</p>
      `,
    };
  }
}
