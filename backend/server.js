// Load env vars before anything else reads process.env (routes configure
// Cloudinary/Pusher at require time).
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRouter = require('./src/routes/auth');
const menuRouter = require('./src/routes/menu');
const orderRouter = require('./src/routes/orders');
const userRouter = require('./src/routes/users');
const uploadRouter = require('./src/routes/upload');
const storeRouter = require('./src/routes/store');
const pusherRouter = require('./src/routes/pusher');
const prisma = require('./src/utils/prisma');
const { notFound, errorHandler } = require('./src/middleware/errors');

if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'test') {
  console.error('[Startup] JWT_SECRET is not set. Refusing to start.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3001;

// Behind Vercel / a load balancer: needed for correct client IPs (rate limits).
app.set('trust proxy', 1);
app.disable('x-powered-by');

const defaultOrigins = [
  'https://campus-bites-web.vercel.app',
  'http://localhost:3000',
];
const allowedOrigins = new Set([
  ...defaultOrigins,
  ...(process.env.CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
]);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  // Unknown origins simply get no CORS headers (browser blocks them) instead
  // of crashing the request with a 500.
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

app.use('/api/auth', authRouter);
app.use('/api/menu', menuRouter);
app.use('/api/orders', orderRouter);
app.use('/api/users', userRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/store', storeRouter);
app.use('/api/pusher', pusherRouter);

// Maps a database connection error to a short, secret-free reason so a
// misconfigured deploy can be diagnosed from /api/health alone.
const dbFailureReason = (error) => {
  const code = error?.errorCode || error?.code;
  const message = error?.message || '';
  if (/Environment variable not found: DATABASE_URL/i.test(message)) return 'database_url_missing';
  if (code === 'P1012' || code === 'P1013' || /must start with the protocol/i.test(message)) return 'invalid_database_url';
  if (code === 'P1000' || /authentication failed|password authentication/i.test(message)) return 'authentication_failed';
  if (code === 'P1003' || /database .* does not exist/i.test(message)) return 'database_does_not_exist';
  if (['P1001', 'P1002', 'P1017'].includes(code) || /can't reach database server|timed out/i.test(message)) {
    return 'database_unreachable';
  }
  return 'unknown';
};

// Liveness + readiness: verifies the database is reachable. Used by the
// Docker HEALTHCHECK and uptime monitors.
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up', timestamp: new Date().toISOString() });
  } catch (error) {
    const reason = dbFailureReason(error);
    console.error(`[Health] Database check failed (${reason}):`, error.message);
    res.status(503).json({ status: 'degraded', database: 'down', reason, timestamp: new Date().toISOString() });
  }
});

app.get('/api/status', (req, res) => {
  res.json({
    message: 'Campus Bites API is running smoothly!',
    service: 'Backend',
    realtimeProvider: 'Pusher',
    features: ['Customer Notifications', 'Vendor Alerts', 'Store Status'],
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Campus Bites API', version: '2.1.0' });
});

app.use(notFound);
app.use(errorHandler);

// Only start listening when this file is run directly (not required by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
