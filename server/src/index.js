import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import productRoutes from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import brandRoutes from './routes/brands.js';
import bannerRoutes from './routes/banners.js';
import authRoutes from './routes/auth.js';
import cartRoutes from './routes/cart.js';
import orderRoutes from './routes/orders.js';
import inquiryRoutes from './routes/inquiries.js';
import newsletterRoutes from './routes/newsletter.js';
import adminRoutes from './routes/admin.js';
import uploadRoutes from './routes/upload.js';
import addressRoutes from './routes/addresses.js';
import paymentRoutes from './routes/payments.js';
import pincodeRoutes from './routes/pincode.js';
import pool from './config/db.js';
import { extraUploadRoots, uploadRoot } from './config/uploads.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

const app = express();
const PORT = process.env.PORT || 4000;

const allowedOrigins = [
  'http://localhost:5175',
  'http://127.0.0.1:5175',
  'http://localhost:5177',
  'http://127.0.0.1:5177',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://thedenimforge.com',
  'https://www.thedenimforge.com',
  process.env.CLIENT_URL,
].filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const host = new URL(origin).hostname;
    return host === 'thedenimforge.com' || host.endsWith('.thedenimforge.com');
  } catch {
    return false;
  }
}

app.use(cors({
  origin: (origin, cb) => {
    cb(null, isAllowedOrigin(origin));
  },
  credentials: true,
}));
app.use(express.json({
  limit: '2mb',
  verify: (req, _res, buf) => {
    req.rawBody = buf.toString('utf8');
  },
}));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(uploadRoot));
for (const dir of extraUploadRoots) {
  app.use('/uploads', express.static(dir));
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      name: 'The Denim Forge API',
      site: process.env.SITE_URL || 'https://thedenimforge.com',
      db: 'connected',
      uptime_sec: Math.floor(process.uptime()),
    });
  } catch (err) {
    console.error('Health check DB error:', err.message);
    res.status(503).json({
      status: 'degraded',
      name: 'The Denim Forge API',
      db: 'disconnected',
      error: 'Database unavailable',
    });
  }
});

app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/pincode', pincodeRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/upload', uploadRoutes);
app.use('/api/addresses', addressRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Photo 12 MB se badi hai. Compress karke upload karo.' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
