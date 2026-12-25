import { hdfcConfigured } from './hdfc.js';
import { kmoneypayConfigured } from './kmoneypay.js';

/** Prefer KMoneyPay when its keys are set; otherwise keep HDFC UPI. */
export function activeUpiProvider() {
  if (kmoneypayConfigured()) return 'kmoneypay';
  if (hdfcConfigured()) return 'hdfc';
  return null;
}

export function upiConfigured() {
  return Boolean(activeUpiProvider());
}
