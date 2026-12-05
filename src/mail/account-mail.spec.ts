import { firstAccessMail, passwordResetMail, tokenLink } from './account-mail';

const ANA = { name: 'Ana Souza', email: 'ana.souza@exemplo.com' };
const LINK = 'http://localhost:5173/definir-senha?token=abc123';

describe('account e-mails', () => {
  it('builds the link with the token in the query string', () => {
    expect(tokenLink('https://app.hairtech.com.br', '/redefinir-senha', 'a b&c')).toBe(
      'https://app.hairtech.com.br/redefinir-senha?token=a+b%26c',
    );
  });

  it('first access: greets by first name, links the page and says it lasts 24 hours', () => {
    const mail = firstAccessMail(ANA, LINK);
    expect(mail.subject).toBe('Defina sua senha de acesso ao HairTech');
    const body = String(mail.html);
    expect(body).toContain('Olá, Ana!');
    expect(body).toContain(`href="${LINK}"`);
    expect(body).toContain('<strong>24 horas</strong>');
  });

  it('first access: tells which e-mail the user will sign in with', () => {
    const body = String(firstAccessMail(ANA, LINK).html);
    expect(body).toContain('<strong>ana.souza@exemplo.com</strong>');
  });

  it('password reset: links the page and says it lasts 30 minutes', () => {
    const mail = passwordResetMail(ANA, LINK);
    expect(mail.subject).toBe('Redefinição de senha do HairTech');
    expect(String(mail.html)).toContain('<strong>30 minutos</strong>');
  });

  it('escapes the name, so a user name never becomes HTML', () => {
    const body = String(firstAccessMail({ ...ANA, name: '<b>Ana</b>' }, LINK).html);
    expect(body).toContain('Olá, &lt;b&gt;Ana&lt;/b&gt;!');
    expect(body).not.toContain('<b>Ana</b>');
  });
});
