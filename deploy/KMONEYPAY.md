# KMoneyPay UPI setup

## Callback URL

Save this Payin Callback URL in the KMoneyPay merchant dashboard:

```
https://thedenimforge.com/api/payments/kmoneypay/callback
```

The endpoint accepts `POST` JSON only. It verifies `X-KMoneyPay-Timestamp` and `X-KMoneyPay-Signature` with HMAC-SHA256 before marking an order paid.

## Server env

Add these to `server/.env` on the VPS, then restart the API:

```
KMONEYPAY_API_KEY=
KMONEYPAY_API_SECRET=
KMONEYPAY_BASE_URL=https://www.kmoneypay.in
```

## IP whitelist

KMoneyPay accepts API calls only from whitelisted server IPs. Whitelist the public IP of the machine that runs the Denim Forge API.

## Checkout flow

1. Buyer chooses UPI at checkout.
2. The API creates a KMoneyPay collection with `reference_id` = order number.
3. The buyer pays the returned UPI intent / QR.
4. The site polls `/api/v1/collection/status` and also accepts the signed callback.
5. The order is marked paid only when status is `SUCCESS` and the amount matches.
