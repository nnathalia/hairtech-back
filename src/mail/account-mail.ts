import { html, type MailContent, type SafeHtml } from '@nestjs/mail';

/** Paths of the front-end pages that read ?token= and call the API (POST /auth/...). */
export const FIRST_ACCESS_PATH = '/definir-senha';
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
    html: layout({
      preheader: 'Sua conta no HairTech está pronta. Defina sua senha para começar.',
      title: 'Boas-vindas ao HairTech',
      body: html`
        ${paragraph(html`Olá, ${firstName(recipient.name)}!`)}
        ${paragraph(html`
          Uma conta foi criada para você no HairTech, o sistema de gestão do salão. Para começar a
          usar, defina a sua senha de acesso.
        `)}
        ${button(link, 'Definir minha senha')}
        ${notice(html`
          Você vai entrar com o e-mail <strong>${recipient.email}</strong>.<br />
          Este link vale por <strong>24 horas</strong> e só pode ser usado uma vez. Se ele expirar,
          peça um novo convite ao administrador do salão.
        `)}
        ${fallbackLink(link)}
      `,
    }),
  };
}

/** RF04: link to set a new password (valid for 30 minutes). */
export function passwordResetMail(recipient: MailRecipient, link: string): MailContent {
  return {
    subject: 'Redefinição de senha do HairTech',
    html: layout({
      preheader: 'Use o link deste e-mail para criar uma nova senha. Ele vale por 30 minutos.',
      title: 'Redefinição de senha',
      body: html`
        ${paragraph(html`Olá, ${firstName(recipient.name)}!`)}
        ${paragraph(html`
          Recebemos um pedido para redefinir a senha da sua conta no HairTech. Para criar uma nova
          senha, use o botão abaixo.
        `)}
        ${button(link, 'Redefinir minha senha')}
        ${notice(html`
          Este link vale por <strong>30 minutos</strong> e só pode ser usado uma vez.
        `)}
        ${paragraph(html`
          <strong>Não pediu a redefinição?</strong> Ignore este e-mail: a sua senha continua a
          mesma.
        `)}
        ${fallbackLink(link)}
      `,
    }),
  };
}

/* Brand colors, the same as the front-end's design tokens (globals.css). */
const COLOR = {
  greenDark: '#1e3d32',
  green: '#2b5748',
  greenTint: '#e6efea',
  gold: '#c9a227',
  background: '#f7f5f0',
  ink: '#1a1a1a',
  muted: '#6b7280',
  divider: '#eeeae1',
};

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** "Ana Souza" → "Ana": a friendlier greeting. */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

function paragraph(content: SafeHtml): SafeHtml {
  return html`<p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: ${COLOR.ink}">
    ${content}
  </p>`;
}

/**
 * A table-based button: it keeps its padding and color in Outlook, which ignores most CSS on
 * links.
 */
function button(link: string, label: string): SafeHtml {
  return html`
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 28px 0">
      <tr>
        <td align="center" bgcolor="${COLOR.green}" style="border-radius: 10px">
          <a
            href="${link}"
            target="_blank"
            style="display: inline-block; padding: 14px 28px; font-family: ${FONT}; font-size: 15px; font-weight: bold; color: #ffffff; text-decoration: none; border-radius: 10px"
            >${label}</a
          >
        </td>
      </tr>
    </table>
  `;
}

/** A highlighted box for what the user must know (validity, login). */
function notice(content: SafeHtml): SafeHtml {
  return html`
    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      style="margin: 0 0 20px"
    >
      <tr>
        <td
          style="background: ${COLOR.greenTint}; border-left: 3px solid ${COLOR.green}; border-radius: 6px; padding: 14px 16px; font-size: 14px; line-height: 1.6; color: ${COLOR.greenDark}"
        >
          ${content}
        </td>
      </tr>
    </table>
  `;
}

function fallbackLink(link: string): SafeHtml {
  return html`
    <p
      style="margin: 24px 0 0; padding-top: 20px; border-top: 1px solid ${COLOR.divider}; font-size: 12px; line-height: 1.6; color: ${COLOR.muted}"
    >
      Se o botão não funcionar, copie e cole este endereço no navegador:<br />
      <a href="${link}" style="color: ${COLOR.green}; word-break: break-all">${link}</a>
    </p>
  `;
}

/**
 * The page around every account e-mail: a header with the brand, a white card and a footer.
 * Tables and inline styles, because e-mail clients (Gmail, Outlook) drop <style> and most layout
 * CSS. The preheader is the hidden text the inbox shows next to the subject.
 */
function layout({
  preheader,
  title,
  body,
}: {
  preheader: string;
  title: string;
  body: SafeHtml;
}): SafeHtml {
  return html`
    <div style="margin: 0; padding: 0; background: ${COLOR.background}">
      <div
        style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px; color: ${COLOR.background}"
      >
        ${preheader}
      </div>
      <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        bgcolor="${COLOR.background}"
        style="background: ${COLOR.background}; font-family: ${FONT}"
      >
        <tr>
          <td align="center" style="padding: 32px 16px">
            <table
              role="presentation"
              width="100%"
              cellpadding="0"
              cellspacing="0"
              border="0"
              style="max-width: 560px; background: #ffffff; border: 1px solid ${COLOR.divider}; border-radius: 14px; overflow: hidden"
            >
              <tr>
                <td
                  bgcolor="${COLOR.greenDark}"
                  style="background: ${COLOR.greenDark}; padding: 24px 32px; border-bottom: 3px solid ${COLOR.gold}"
                >
                  <span
                    style="font-family: ${FONT}; font-size: 22px; font-weight: bold; letter-spacing: 0.5px; color: #ffffff"
                    >Hair<span style="color: ${COLOR.gold}">Tech</span></span
                  >
                </td>
              </tr>
              <tr>
                <td style="padding: 32px">
                  <h1
                    style="margin: 0 0 20px; font-family: ${FONT}; font-size: 22px; line-height: 1.3; font-weight: bold; color: ${COLOR.greenDark}"
                  >
                    ${title}
                  </h1>
                  ${body}
                </td>
              </tr>
            </table>
            <p
              style="max-width: 560px; margin: 20px auto 0; font-family: ${FONT}; font-size: 12px; line-height: 1.6; color: ${COLOR.muted}; text-align: center"
            >
              Este é um e-mail automático do HairTech. Não é preciso respondê-lo.
            </p>
          </td>
        </tr>
      </table>
    </div>
  `;
}
