import crypto from 'crypto';
import assert from 'assert';
import { verifyKmoneyWebhook, amountsMatch, readIntentUrl, readPayinStatus } from './kmoneypay.js';

process.env.KMONEYPAY_API_KEY = 'test-key';
process.env.KMONEYPAY_API_SECRET = 'test-secret';

const rawBody = JSON.stringify({
  event_status: 'SUCCESS',
  reference_id: 'DFTESTORDER01',
  txn_amount: '500.00',
  utr: '412345678901',
});
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = crypto
  .createHmac('sha256', 'test-secret')
  .update(`${timestamp}.${rawBody}`)
  .digest('hex');

assert.equal(
  verifyKmoneyWebhook({ rawBody, timestamp, signature }),
  true,
  'valid webhook signature should pass'
);
assert.equal(
  verifyKmoneyWebhook({ rawBody, timestamp, signature: '00'.repeat(32) }),
  false,
  'bad signature should fail'
);
assert.equal(
  verifyKmoneyWebhook({
    rawBody,
    timestamp: String(Math.floor(Date.now() / 1000) - 1000),
    signature,
  }),
  false,
  'expired timestamp should fail'
);
assert.equal(amountsMatch('199.00', 199), true);
assert.equal(amountsMatch('199.00', '198.00'), false);
assert.equal(
  readIntentUrl({ intent: 'upi://pay?pa=merchant@upi&am=100' }),
  'upi://pay?pa=merchant@upi&am=100'
);
assert.equal(readIntentUrl({ intent_url: 'upi://pay?pa=docs@upi' }), 'upi://pay?pa=docs@upi');
assert.equal(readPayinStatus({ get_intent_status: 'PENDING' }), 'PENDING');
assert.equal(readPayinStatus({ status: 'SUCCESS' }), 'SUCCESS');

console.log('kmoneypay webhook checks passed');
