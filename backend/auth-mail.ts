import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';

@Injectable()
export class AuthMail {
  private readonly transport = process.env.AUTH_SMTP_URL ? createTransport(process.env.AUTH_SMTP_URL) : undefined;
  private readonly from = process.env.AUTH_MAIL_FROM;
  private readonly origin = new URL(process.env.AUTH_WEB_ORIGIN ?? 'http://localhost:3000');
  private readonly logMail = process.env.NODE_ENV !== 'production';

  constructor() {
    if ((!this.transport && !this.logMail) || (this.transport && !this.from)) {
      throw new Error('Configure AUTH_SMTP_URL and AUTH_MAIL_FROM for authentication email.');
    }
    if (!this.logMail && (!process.env.AUTH_WEB_ORIGIN || this.origin.protocol !== 'https:')) {
      throw new Error('Set AUTH_WEB_ORIGIN to the HTTPS frontend origin.');
    }
  }

  code(email: string, code: string) {
    return this.send(email, 'Your CBE SSL verification code', 'Verification code: ' + code);
  }

  reset(email: string, token: string) {
    const url = new URL('/forgot-password', this.origin);
    url.searchParams.set('token', token);
    return this.send(email, 'Reset your CBE SSL password', url.href);
  }

  private async send(email: string, subject: string, message: string) {
    if (this.transport) {
      await this.transport.sendMail({ from: this.from, to: email, subject, text: message });
    } else {
      console.info('[Local auth mail] ' + email + ' | ' + subject + ' | ' + message);
    }
  }
}
