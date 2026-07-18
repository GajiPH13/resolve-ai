import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { environment } from './runtime.js';

type Mail = { to: string; subject: string; text: string };
export async function sendMail(mail: Mail): Promise<void> {
  if (environment.EMAIL_PROVIDER === 'resend') {
    const result = await new Resend(environment.RESEND_API_KEY).emails.send({
      from: environment.EMAIL_FROM,
      ...mail,
    });
    if (result.error) throw new Error('Email provider rejected the message');
    return;
  }
  const transport = nodemailer.createTransport({
    host: environment.SMTP_HOST,
    port: environment.SMTP_PORT,
    secure: false,
  });
  await transport.sendMail({ from: environment.EMAIL_FROM, ...mail });
}

export function sendMailInBackground(mail: Mail): void {
  void sendMail(mail).catch(() => {
    /* Provider details are intentionally not logged. */
  });
}
