import { emailjsConfigured, sendOtpEmail as sendOtpEmailJs } from './emailjs.js';
import { brevoConfigured, sendOtpEmailBrevo } from './brevo.js';

export function otpMailConfigured() {
  return brevoConfigured() || emailjsConfigured();
}

export function otpMailProvider() {
  if (brevoConfigured()) return 'brevo';
  if (emailjsConfigured()) return 'emailjs';
  return 'none';
}

export async function sendOtpEmail(payload) {
  if (brevoConfigured()) return sendOtpEmailBrevo(payload);
  return sendOtpEmailJs(payload);
}
