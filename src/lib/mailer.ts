import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

// Envio de e-mail via SMTP configurável no .env.
// Se SMTP não estiver configurado, as rotas devolvem o link para o admin
// copiar/entregar manualmente (dev e MVP sem provedor de e-mail).

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  if (!smtpConfigured()) return false;
  try {
    await getTransporter().sendMail({
      from: process.env.MAIL_FROM || 'Verbete <no-reply@jogos.edersongoncalves.online>',
      ...opts,
    });
    return true;
  } catch (err) {
    console.error('[mailer] falha ao enviar:', err);
    return false;
  }
}

const wrapper = (title: string, bodyHtml: string, ctaLabel: string, ctaUrl: string) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px">
  <h1 style="font-size:24px;letter-spacing:4px;text-align:center;margin-bottom:24px">VERBETE</h1>
  <p style="font-size:15px;line-height:1.5">${bodyHtml}</p>
  <p style="text-align:center;margin:28px 0">
    <a href="${ctaUrl}"
       style="background:#6aaa64;color:#fff;text-decoration:none;font-weight:bold;
              padding:12px 24px;border-radius:6px;display:inline-block">
      ${ctaLabel}
    </a>
  </p>
  <p style="font-size:12px;color:#888;text-align:center">
    Se o botão não funcionar, copie este link:<br/>
    <a href="${ctaUrl}" style="color:#6aaa64;word-break:break-all">${ctaUrl}</a>
  </p>
  <p style="font-size:12px;color:#888;text-align:center">
    ${title} — se você não esperava este e-mail, pode ignorá-lo.
  </p>
</div>`;

export function inviteEmail(to: string, url: string) {
  return {
    to,
    subject: 'Você foi convidado para o Verbete',
    html: wrapper(
      'Convite',
      'Você foi convidado a jogar o <b>Verbete</b>! Crie sua senha para ativar a conta e começar a acompanhar suas estatísticas.',
      'Criar minha conta',
      url
    ),
    text: `Você foi convidado a jogar o Verbete. Crie sua senha: ${url}`,
  };
}

export function resetEmail(to: string, url: string) {
  return {
    to,
    subject: 'Redefinição de senha — Verbete',
    html: wrapper(
      'Redefinição de senha',
      'Recebemos um pedido para redefinir sua senha no <b>Verbete</b>. Escolha uma nova senha clicando no botão abaixo. O link expira em 1 hora.',
      'Redefinir minha senha',
      url
    ),
    text: `Redefina sua senha (link expira em 1 hora): ${url}`,
  };
}
