# The Denim Forge

Premium wholesale jeans e-commerce platform by **CODEQUIP WEBTECH PRIVATE LIMITED**.

**Live Domain:** https://thedenimforge.com

## Tech Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **Backend:** Node.js + Express
- **Database:** PostgreSQL

## Company Details

- **Company:** CODEQUIP WEBTECH PRIVATE LIMITED
- **Email:** codequipwebtech@gmail.com
- **Phone:** 8424939262
- **Address:** Shop No 22, Building Number 2, B Wing, Navkar Bahar, Ghanshyam Gupte Road, Vishnu Nagar, Dombivli West 421202

## Setup

```bash
npm run install:all
createdb thedenimforge
cp server/.env.example server/.env
npm run db:setup
npm run db:migrate --prefix server
npm run db:seed
npm run db:fix-images --prefix server
npm run dev
```

## Production (thedenimforge.com)

SERVER .env
```
DATABASE_URL=postgresql://user:pass@host:5432/thedenimforge
PORT=4000
JWT_SECRET=your_strong_random_secret_min_32_chars
CLIENT_URL=https://thedenimforge.com
SITE_URL=https://thedenimforge.com
```

### Client `.env`
```
VITE_SITE_URL=https://thedenimforge.com
VITE_API_URL=https://thedenimforge.com/api
```

Use Nginx (`deploy/nginx.conf`) to proxy `/api` → Node backend and `/` → React build.
Run API with PM2: `pm2 start deploy/ecosystem.config.cjs`

### Deploy steps (VPS)
```bash
# 1. Clone & install
git clone <repo> /var/www/thedenimforge && cd /var/www/thedenimforge
npm run install:all

# 2. Database
createdb thedenimforge
cp server/.env.example server/.env   # edit with production values
npm run db:setup && npm run db:migrate --prefix server
npm run db:seed --prefix server
npm run db:fix-images --prefix server

# 3. Build frontend (uses client/.env.production)
npm run build

# 4. Start API
pm2 start deploy/ecosystem.config.cjs && pm2 save

# 5. Nginx + SSL
sudo cp deploy/nginx.conf /etc/nginx/sites-available/thedenimforge.com
sudo ln -s /etc/nginx/sites-available/thedenimforge.com /etc/nginx/sites-enabled/
sudo certbot --nginx -d thedenimforge.com -d www.thedenimforge.com
sudo nginx -t && sudo systemctl reload nginx
```

## OTP email

Login and registration codes use Brevo when `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` are set. The free Brevo plan allows 300 emails a day.

1. Create a free account at https://www.brevo.com
2. Add and authenticate `thedenimforge.com` in Brevo. The domain DNS is on GoDaddy.
3. Create a sender such as `otp@thedenimforge.com`
4. Put the API key in `server/.env`:

```
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=otp@thedenimforge.com
BREVO_SENDER_NAME=The Denim Forge
```

Until those values are set, the server keeps using EmailJS.

## KMoneyPay UPI

Checkout uses KMoneyPay when `KMONEYPAY_API_KEY` and `KMONEYPAY_API_SECRET` are set in `server/.env`.

Pay-in callback URL (save this in the KMoneyPay dashboard as the Payin Callback URL):

```
https://thedenimforge.com/api/payments/kmoneypay/callback
```

Ask KMoneyPay to whitelist the VPS public IP. The API rejects calls from IPs that are not on the merchant whitelist.

```
KMONEYPAY_API_KEY=your_api_key
KMONEYPAY_API_SECRET=your_api_secret
KMONEYPAY_BASE_URL=https://www.kmoneypay.in
```

## Admin Panel

- **URL:** https://thedenimforge.com/admin

Features: Dashboard, Products CRUD, Orders management, Wholesale inquiries.

## Policy Pages

- `/terms` — Terms & Conditions
- `/privacy` — Privacy Policy
- `/shipping` — Shipping & Delivery
- `/refund` — Cancellation & Refund
- `/payment` — Fees & Payments
- `/wholesale-terms` — Wholesale Terms

## Images

Product, category & slider images are local JPGs in `client/public/images/`.
Run `npm run db:download-images --prefix server` then `npm run db:fix-images` to sync DB.
