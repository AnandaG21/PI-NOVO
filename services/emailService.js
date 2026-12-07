/**
 * Serviço de E-mail — SEM (Sistema Escola Musical)
 * Suporta: Resend (Recomendado Vercel) | SendGrid (Vercel) | SMTP/nodemailer | console (dev)
 */
require('dotenv').config();

// ─── Detecta qual provedor usar ─────────────────────────────────────────────
const USE_RESEND   = !!process.env.RESEND_API_KEY;
const USE_SENDGRID = !USE_RESEND && !!process.env.SENDGRID_API_KEY;
const USE_SMTP     = !USE_RESEND && !USE_SENDGRID && !!process.env.EMAIL_USER;
const IS_DEV       = process.env.NODE_ENV !== 'production';

let sgMail  = null;
let nodemailerTransport = null;

if (USE_SENDGRID) {
  sgMail = require('@sendgrid/mail');
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else if (USE_SMTP) {
  const nodemailer = require('nodemailer');
  nodemailerTransport = nodemailer.createTransport({
    host:   process.env.EMAIL_HOST   || 'smtp-mail.outlook.com',
    port:   parseInt(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: {
      ciphers: 'SSLv3',
      rejectUnauthorized: false,
    },
  });
}

// ─── Remetente padrão ────────────────────────────────────────────────────────
const FROM_EMAIL = process.env.EMAIL_FROM || process.env.EMAIL_USER || 'onboarding@resend.dev';
const FROM_NAME  = process.env.EMAIL_FROM_NAME || 'SEM — Escola de Música';

// ─── Função principal de envio ───────────────────────────────────────────────
async function enviarEmail({ to, subject, html, text }) {
  // 1. Provedor Resend (HTTP REST API — Funciona 100% no Vercel Serverless)
  if (USE_RESEND) {
    const resendFrom = process.env.RESEND_FROM || `${FROM_NAME} <onboarding@resend.dev>`;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [to],
        subject,
        html,
        text: text || html.replace(/<[^>]+>/g, ''),
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(`Erro Resend (${response.status}): ${data.message || JSON.stringify(data)}`);
    }
    console.log(`📧 [Resend] E-mail enviado para: ${to} (ID: ${data.id})`);
    return;
  }

  const msg = {
    from: `"${FROM_NAME}" <${FROM_EMAIL}>`,
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]+>/g, ''),
  };

  // 2. Provedor SendGrid (HTTP REST API — Funciona no Vercel)
  if (USE_SENDGRID) {
    await sgMail.send({ ...msg, from: { email: FROM_EMAIL, name: FROM_NAME } });
    console.log(`📧 [SendGrid] E-mail enviado para: ${to}`);
    return;
  }

  // 3. Provedor SMTP / Nodemailer (servidor tradicional / VPS)
  if (USE_SMTP) {
    await nodemailerTransport.sendMail(msg);
    console.log(`📧 [SMTP] E-mail enviado para: ${to}`);
    return;
  }

  // Modo desenvolvimento — exibe no console
  console.log('\n══════════════════════════════════════════════════');
  console.log(`📧 [DEV] E-mail não enviado (sem provedor configurado)`);
  console.log(`   Para: ${to}`);
  console.log(`   Assunto: ${subject}`);
  console.log(`   Conteúdo:\n${text || html.replace(/<[^>]+>/g, '')}`);
  console.log('══════════════════════════════════════════════════\n');
}

// ─── Templates de e-mail ─────────────────────────────────────────────────────

/**
 * Envia e-mail de recuperação de senha com link de redefinição.
 * @param {string} destino  - E-mail do destinatário
 * @param {string} nome     - Nome do usuário
 * @param {string} link     - URL completa de redefinição
 */
async function enviarEmailRecuperacaoSenha(destino, nome, link) {
  const primeiroNome = (nome || 'usuário').split(' ')[0];

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Recuperação de Senha</title>
</head>
<body style="margin:0;padding:0;background:#f0f7f5;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f7f5;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1fa89b,#38bfae);border-radius:20px 20px 0 0;padding:36px 40px;text-align:center;">
              <div style="font-size:36px;margin-bottom:8px;">🎵</div>
              <div style="font-size:22px;font-weight:800;color:#fff;letter-spacing:0.5px;">Escola de Música</div>
              <div style="font-size:13px;color:rgba(255,255,255,0.85);margin-top:4px;">Sistema de Gestão — SEM</div>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="background:#fff;padding:40px;border-radius:0 0 20px 20px;box-shadow:0 8px 32px rgba(23,77,72,0.10);">

              <div style="text-align:center;margin-bottom:28px;">
                <div style="width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,#ef7434,#ff8b4d);display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px;">
                  <span style="font-size:30px;">🔑</span>
                </div>
                <h1 style="font-size:24px;font-weight:800;color:#174d48;margin:0 0 8px;">Redefinição de Senha</h1>
                <p style="font-size:14px;color:#62827e;margin:0;">Recebemos uma solicitação para redefinir sua senha.</p>
              </div>

              <p style="font-size:15px;color:#2d4a47;margin:0 0 20px;">Olá, <strong>${primeiroNome}</strong>!</p>

              <p style="font-size:14px;color:#3d5e5a;line-height:1.7;margin:0 0 28px;">
                Clique no botão abaixo para criar uma nova senha. Este link é válido por <strong>1 hora</strong>.
                Se você não solicitou a redefinição, ignore este e-mail — sua senha permanece a mesma.
              </p>

              <!-- Botão -->
              <div style="text-align:center;margin:0 0 28px;">
                <a href="${link}"
                   style="display:inline-block;padding:16px 36px;background:linear-gradient(90deg,#ef7434,#ff8b4d);color:#fff;text-decoration:none;border-radius:30px;font-size:15px;font-weight:700;letter-spacing:0.5px;box-shadow:0 8px 20px rgba(239,116,52,0.35);">
                  Redefinir minha senha
                </a>
              </div>

              <!-- Link alternativo -->
              <div style="background:#f8fcfb;border:1px dashed #b6ece4;border-radius:12px;padding:14px 18px;margin-bottom:24px;">
                <p style="font-size:12px;color:#62827e;margin:0 0 6px;font-weight:600;">Se o botão não funcionar, copie e cole o link abaixo:</p>
                <a href="${link}" style="font-size:12px;color:#1fa89b;word-break:break-all;text-decoration:none;">${link}</a>
              </div>

              <!-- Aviso de segurança -->
              <div style="background:#fff8f5;border-left:4px solid #ef7434;border-radius:0 10px 10px 0;padding:14px 16px;margin-bottom:24px;">
                <p style="font-size:12.5px;color:#8a4c2a;margin:0;line-height:1.6;">
                  ⚠️ <strong>Atenção:</strong> Se você não fez essa solicitação, entre em contato com a secretaria da escola imediatamente.
                </p>
              </div>

              <!-- Rodapé -->
              <hr style="border:none;border-top:1px solid #edf6f4;margin:24px 0;">
              <p style="font-size:12px;color:#92aca7;text-align:center;margin:0;line-height:1.6;">
                Este e-mail foi enviado automaticamente pelo Sistema de Gestão da Escola de Música.<br>
                Não responda a este e-mail.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await enviarEmail({
    to: destino,
    subject: '🔑 Redefinição de senha — Escola de Música',
    html,
  });
}

/**
 * Envia e-mail com código de verificação de 6 dígitos para recuperação de senha.
 * @param {string} destino - E-mail do destinatário
 * @param {string} nome    - Nome do usuário
 * @param {string} codigo  - Código numérico de 6 dígitos
 */
async function enviarCodigoRecuperacao(destino, nome, codigo) {
  const primeiroNome = (nome || 'usuário').split(' ')[0];

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Código de Verificação</title>
</head>
<body style="margin:0;padding:0;background:#f0f7f5;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f7f5;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1fa89b,#38bfae);border-radius:20px 20px 0 0;padding:36px 40px;text-align:center;">
              <div style="font-size:36px;margin-bottom:8px;">🎵</div>
              <div style="font-size:22px;font-weight:800;color:#fff;letter-spacing:0.5px;">Escola de Música</div>
              <div style="font-size:13px;color:rgba(255,255,255,0.85);margin-top:4px;">Sistema de Gestão — SEM</div>
            </td>
          </tr>

          <!-- Corpo -->
          <tr>
            <td style="background:#fff;padding:40px;border-radius:0 0 20px 20px;box-shadow:0 8px 32px rgba(23,77,72,0.10);">

              <div style="text-align:center;margin-bottom:28px;">
                <div style="width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,#ef7434,#ff8b4d);display:inline-flex;align-items:center;justify-content:center;margin-bottom:16px;">
                  <span style="font-size:30px;">🔐</span>
                </div>
                <h1 style="font-size:24px;font-weight:800;color:#174d48;margin:0 0 8px;">Código de Verificação</h1>
                <p style="font-size:14px;color:#62827e;margin:0;">Recebemos uma solicitação para redefinir sua senha.</p>
              </div>

              <p style="font-size:15px;color:#2d4a47;margin:0 0 16px;">Olá, <strong>${primeiroNome}</strong>!</p>

              <p style="font-size:14px;color:#3d5e5a;line-height:1.7;margin:0 0 24px;">
                Copie o código de 6 dígitos abaixo e insira na tela de verificação para prosseguir com a troca da sua senha:
              </p>

              <!-- Caixa do Código -->
              <div style="text-align:center;margin:30px 0;">
                <div style="display:inline-block;background:#f0fdf9;border:2px dashed #1fa89b;border-radius:18px;padding:22px 38px;">
                  <span style="font-size:13px;font-weight:700;color:#62827e;text-transform:uppercase;letter-spacing:1px;display:block;margin-bottom:8px;">Seu Código</span>
                  <span style="font-size:38px;font-weight:800;letter-spacing:12px;color:#174d48;font-family:'Consolas','Courier New',monospace;display:block;margin-left:12px;">${codigo}</span>
                  <span style="font-size:12px;color:#ef7434;font-weight:600;display:block;margin-top:8px;">⏱ Válido por 15 minutos</span>
                </div>
              </div>

              <!-- Aviso de segurança -->
              <div style="background:#fff8f5;border-left:4px solid #ef7434;border-radius:0 10px 10px 0;padding:14px 16px;margin:28px 0 24px;">
                <p style="font-size:12.5px;color:#8a4c2a;margin:0;line-height:1.6;">
                  ⚠️ <strong>Atenção:</strong> Nunca compartilhe este código com ninguém. Se você não fez essa solicitação, ignore este e-mail.
                </p>
              </div>

              <!-- Rodapé -->
              <hr style="border:none;border-top:1px solid #edf6f4;margin:24px 0;">
              <p style="font-size:12px;color:#92aca7;text-align:center;margin:0;line-height:1.6;">
                Este e-mail foi enviado automaticamente pelo Sistema de Gestão da Escola de Música.<br>
                Não responda a este e-mail.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await enviarEmail({
    to: destino,
    subject: `🔐 Seu código de verificação: ${codigo} — Escola de Música`,
    html,
    text: `Olá ${primeiroNome},\n\nSeu código de recuperação de senha é: ${codigo}\n\nEle é válido por 15 minutos.\nSe você não solicitou, ignore esta mensagem.`,
  });
}

function escHtml(valor) {
  return String(valor == null ? '' : valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Envia e-mail de confirmação de pagamento de mensalidade (não bloqueante quando chamado com catch).
 */
async function enviarConfirmacaoPagamento({
  destino,
  nomeDestinatario,
  alunoNome,
  referencia,
  cursoNome,
  turmaNome,
  valorPago,
  dataPagamento,
  metodoLabel,
  protocolo,
  linkRecibo
}) {
  const emailLimpo = String(destino || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) return;

  const primeiroNome = escHtml((nomeDestinatario || alunoNome || 'aluno').split(' ')[0]);
  const valorFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(valorPago || 0));
  const dataBR = /^\d{4}-\d{2}-\d{2}$/.test(String(dataPagamento || ''))
    ? String(dataPagamento).split('-').reverse().join('/')
    : escHtml(dataPagamento || '');

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmação de Pagamento</title>
</head>
<body style="margin:0;padding:0;background:#f0f7f5;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f7f5;padding:36px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#059669,#10b981);border-radius:20px 20px 0 0;padding:32px 36px;text-align:center;">
              <div style="font-size:34px;margin-bottom:6px;">✅</div>
              <div style="font-size:21px;font-weight:800;color:#fff;">Pagamento Confirmado</div>
              <div style="font-size:13px;color:rgba(255,255,255,0.9);margin-top:4px;">${escHtml(FROM_NAME)}</div>
            </td>
          </tr>
          <tr>
            <td style="background:#fff;padding:34px 36px;border-radius:0 0 20px 20px;box-shadow:0 8px 32px rgba(15,23,42,0.08);">
              <p style="font-size:15px;color:#1e293b;margin:0 0 14px;">Olá, <strong>${primeiroNome}</strong>!</p>
              <p style="font-size:14px;color:#475569;line-height:1.6;margin:0 0 22px;">
                Confirmamos o recebimento da mensalidade de <strong>${escHtml(referencia)}</strong> referente ao(à) aluno(a) <strong>${escHtml(alunoNome)}</strong>.
              </p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;font-size:13.5px;margin-bottom:22px;">
                <tr><td style="padding:6px 12px;color:#64748b;">Curso / Turma</td><td style="padding:6px 12px;text-align:right;font-weight:600;color:#0f172a;">${escHtml(cursoNome || '—')}${turmaNome ? ' · ' + escHtml(turmaNome) : ''}</td></tr>
                <tr><td style="padding:6px 12px;color:#64748b;">Referência</td><td style="padding:6px 12px;text-align:right;font-weight:600;color:#0f172a;">${escHtml(referencia)}</td></tr>
                <tr><td style="padding:6px 12px;color:#64748b;">Data do Pagamento</td><td style="padding:6px 12px;text-align:right;font-weight:600;color:#0f172a;">${dataBR}</td></tr>
                <tr><td style="padding:6px 12px;color:#64748b;">Forma de Pagamento</td><td style="padding:6px 12px;text-align:right;font-weight:600;color:#0f172a;">${escHtml(metodoLabel)}</td></tr>
                <tr><td style="padding:6px 12px;color:#64748b;">Protocolo</td><td style="padding:6px 12px;text-align:right;font-weight:600;color:#0f172a;">${escHtml(protocolo)}</td></tr>
                <tr><td style="padding:10px 12px 6px;border-top:1px dashed #cbd5e1;color:#065f46;font-weight:700;">Valor Pago</td><td style="padding:10px 12px 6px;border-top:1px dashed #cbd5e1;text-align:right;font-size:17px;font-weight:800;color:#059669;">${valorFormatado}</td></tr>
              </table>
              ${linkRecibo ? `<div style="text-align:center;margin:0 0 22px;"><a href="${escHtml(linkRecibo)}" style="display:inline-block;padding:13px 28px;background:#059669;color:#fff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:700;">Baixar Recibo em PDF</a></div>` : ''}
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
              <p style="font-size:12px;color:#94a3b8;text-align:center;margin:0;">
                Mensagem automática enviada pelo sistema ${escHtml(FROM_NAME)}. Não responda a este e-mail.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await enviarEmail({
    to: emailLimpo,
    subject: `✅ Pagamento confirmado — Mensalidade ${referencia} (${valorFormatado})`,
    html,
    text: `Olá, ${nomeDestinatario || alunoNome}!\n\nConfirmamos o pagamento da mensalidade ${referencia} de ${alunoNome}.\nValor pago: ${valorFormatado}\nData: ${dataBR}\nForma: ${metodoLabel}\nProtocolo: ${protocolo}${linkRecibo ? `\nRecibo: ${linkRecibo}` : ''}`
  });
}

module.exports = {
  enviarEmail,
  enviarEmailRecuperacaoSenha,
  enviarCodigoRecuperacao,
  enviarConfirmacaoPagamento,
};

