import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_PATH = path.join(__dirname, '../templates/otp-verification.html');

export function brevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderOtpHtml({ toEmail, toName, otp, purpose }) {
  const html = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  return html
    .replaceAll('{{to_email}}', escapeHtml(toEmail))
    .replaceAll('{{to_name}}', escapeHtml(toName || 'Customer'))
    .replaceAll('{{otp}}', escapeHtml(otp))
    .replaceAll('{{purpose}}', escapeHtml(purpose));
}

export async function sendOtpEmailBrevo({ toEmail, toName, otp, purpose }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'The Denim Forge';
  const purposeLabel = purpose === 'login' ? 'sign-in' : 'account registration';

  if (!apiKey || !senderEmail) {
    throw new Error('Brevo is not configured');
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail, name: toName || 'Customer' }],
      subject: `${otp} is your The Denim Forge code`,
      htmlContent: renderOtpHtml({
        toEmail,
        toName,
        otp,
        purpose: purposeLabel,
      }),
      textContent: `Your The Denim Forge verification code is ${otp}. It expires in 10 minutes. Do not share this code.`,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error('[Brevo] send failed:', res.status, text);
    throw new Error('Failed to send OTP email. Please try again.');
  }

  return { sent: true, provider: 'brevo' };
}
