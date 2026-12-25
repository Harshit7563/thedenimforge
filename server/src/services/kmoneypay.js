import crypto from 'crypto';

const CFG = {
  get apiKey() {
    return process.env.KMONEYPAY_API_KEY || '';
  },
  get apiSecret() {
    return process.env.KMONEYPAY_API_SECRET || '';
  },
  get baseUrl() {
    return (process.env.KMONEYPAY_BASE_URL || 'https://www.kmoneypay.in').replace(/\/$/, '');
  },
};

export function kmoneypayConfigured() {
  return Boolean(CFG.apiKey && CFG.apiSecret && CFG.baseUrl);
}

function signRequest(timestamp, nonce, rawBody) {
  return crypto
    .createHmac('sha256', CFG.apiSecret)
    .update(`${timestamp}.${nonce}.${rawBody}`)
    .digest('hex');
}

function timingSafeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

async function kmoneypayPost(path, bodyObj) {
  if (!kmoneypayConfigured()) {
    throw new Error('KMoneyPay is not configured');
  }

  const rawBody = JSON.stringify(bodyObj);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const signature = signRequest(timestamp, nonce, rawBody);

  const res = await fetch(`${CFG.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': CFG.apiKey,
      'X-Api-Secret': CFG.apiSecret,
      'X-Timestamp': timestamp,
      'X-Nonce': nonce,
      'X-Signature': signature,
    },
    body: rawBody,
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }

  if (!res.ok || String(data?.status_code || '').toUpperCase() !== 'SUCCESS') {
    const msg =
      data?.response_message ||
      data?.message ||
      text.slice(0, 300) ||
      `KMoneyPay HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  return data;
}

function digitsPhone(phone = '') {
  const d = String(phone).replace(/\D/g, '');
  if (d.length >= 10) return d.slice(-10);
  return d;
}

function safeReferenceId(orderId) {
  const id = String(orderId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  if (id.length < 6) {
    throw new Error('Invalid order id for KMoneyPay');
  }
  return id;
}

function amountValue(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 1 || n > 500000) {
    throw new Error('Order amount is outside KMoneyPay limits');
  }
  return Number(n.toFixed(2));
}

/**
 * Create a KMoneyPay UPI collection and return the intent / QR payload.
 */
export async function createKmoneyPayin({
  orderId,
  amount,
  customerEmail,
  customerPhone,
  customerName,
}) {
  const referenceId = safeReferenceId(orderId);
  const data = await kmoneypayPost('/api/v1/collection/initiate', {
    reference_id: referenceId,
    txn_amount: amountValue(amount),
    payer_name: String(customerName || 'Customer').slice(0, 80),
    payer_email: String(customerEmail || 'orders@thedenimforge.com').slice(0, 120),
    payer_phone: digitsPhone(customerPhone) || '9999999999',
  });

  const payload = data.payload || {};
  const intentUrl = readIntentUrl(payload);
  if (!intentUrl) {
    throw new Error('KMoneyPay did not return a UPI intent URL');
  }

  return {
    reference_id: payload.reference_id || referenceId,
    amount: payload.txn_amount || amountValue(amount).toFixed(2),
    intent_url: intentUrl,
    status: readPayinStatus(payload) || 'PENDING',
    raw: payload,
  };
}

export async function getKmoneyPayinStatus(orderId) {
  const referenceId = safeReferenceId(orderId);
  const data = await kmoneypayPost('/api/v1/collection/status', {
    reference_id: referenceId,
  });
  const payload = data.payload || {};
  return {
    reference_id: payload.reference_id || referenceId,
    amount: payload.txn_amount,
    status: readPayinStatus(payload),
    utr: payload.utr || null,
    raw: payload,
  };
}

/** Live initiate returns payload.intent; docs also mention intent_url. */
export function readIntentUrl(payload = {}) {
  const candidates = [
    payload.intent,
    payload.intent_url,
    payload.upi_intent_url,
    payload.qr_string,
    payload.upi_string,
  ];
  for (const value of candidates) {
    const text = String(value || '').trim();
    if (text) return text;
  }
  return '';
}

/** Live status returns payload.get_intent_status; docs mention status. */
export function readPayinStatus(payload = {}) {
  return String(
    payload.get_intent_status || payload.status || payload.event_status || ''
  ).toUpperCase();
}

export function isKmoneyPaidStatus(status) {
  return String(status || '').toUpperCase() === 'SUCCESS';
}

export function isKmoneyFailedStatus(status) {
  const s = String(status || '').toUpperCase();
  return s === 'FAILED' || s === 'FAILURE' || s === 'EXPIRED' || s === 'CANCELLED';
}

/** Verify KMoneyPay webhook: HMAC-SHA256(timestamp + "." + rawBody, secret). */
export function verifyKmoneyWebhook({ rawBody, timestamp, signature }) {
  if (!CFG.apiSecret) return false;
  const ts = String(timestamp || '');
  const sig = String(signature || '').toLowerCase();
  if (!ts || !sig || rawBody == null) return false;
  if (!/^\d+$/.test(ts)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(ts)) > 300) return false;

  const expected = crypto
    .createHmac('sha256', CFG.apiSecret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');
  return timingSafeEqualHex(expected, sig);
}

export function amountsMatch(expected, received) {
  const a = Number(expected);
  const b = Number(received);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) < 0.011;
}

export { CFG as kmoneypayConfig };
