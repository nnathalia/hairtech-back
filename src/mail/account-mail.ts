import { html, type MailContent, type SafeHtml } from '@nestjs/mail';

/** Paths of the front-end pages that read ?token= and call the API (POST /auth/...). */
export const FIRST_ACCESS_PATH = '/primeiro-acesso';
export const RESET_PASSWORD_PATH = '/redefinir-senha';

/** Who gets the mail: only the name and e-mail are used. */
export interface MailRecipient {
  name: string;
  email: string;
}

/** `${frontendUrl}${path}?token=...`, with the token encoded. */
export function tokenLink(frontendUrl: string, path: string, token: string): string {
  const url = new URL(`${frontendUrl}${path}`);
  url.searchParams.set('token', token);
  return url.toString();
}

/** RF03: link to set the password for the first time (valid for 24 hours). */
export function firstAccessMail(recipient: MailRecipient, link: string): MailContent {
  return {
    subject: 'Defina sua senha de acesso ao HairTech',
    html: layout(html`
      <p>Olá, ${recipient.name}!</p>
      <p>
        Você foi cadastrado no HairTech. Para entrar no sistema, defina a sua senha pelo link
        abaixo.
      </p>
      ${button(link, 'Definir minha senha')}
      <p>
        O link vale por <strong>24 horas</strong> e só pode ser usado uma vez. Se ele expirar, peça
        um novo ao administrador do salão.
      </p>
    `),
  };
}

/** RF04: link to set a new password (valid for 30 minutes). */
export function passwordResetMail(recipient: MailRecipient, link: string): MailContent {
  return {
    subject: 'Redefinição de senha do HairTech',
    html: layout(html`
      <p>Olá, ${recipient.name}!</p>
      <p>
        Recebemos um pedido para redefinir a sua senha do HairTech. Para criar uma nova senha, use o
        link abaixo.
      </p>
      ${button(link, 'Redefinir minha senha')}
      <p>O link vale por <strong>30 minutos</strong> e só pode ser usado uma vez.</p>
      <p>Se você não fez esse pedido, ignore este e-mail: a sua senha continua a mesma.</p>
    `),
  };
}

function button(link: string, label: string): SafeHtml {
  return html`
    <p style="margin: 24px 0">
      <a
        href="${link}"
        style="background: #1f2937; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; display: inline-block"
        >${label}</a
      >
    </p>
    <p style="font-size: 13px; color: #6b7280">
      Se o botão não funcionar, copie e cole este endereço no navegador:<br />${link}
    </p>
  `;
}

function layout(body: SafeHtml): SafeHtml {
  return html`
    <div
      style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.5; color: #111827; max-width: 560px"
    >
      ${body}
      <p style="font-size: 13px; color: #6b7280; margin-top: 32px">
        Este é um e-mail automático do HairTech. Não é preciso respondê-lo.
      </p>
    </div>
  `;
}
