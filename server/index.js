import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

// DB imports
import { connectDB } from './config/db.js';
import { syncSQLModels } from './models/sqlModels.js';
import { seedDatabase } from './config/seed.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import addressRoutes from './routes/addressRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import promptRoutes from './routes/promptRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import brandRoutes from './routes/brandRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1);

// Security Middlewares
app.use(helmet({
  crossOriginResourcePolicy: false // Allows loading local uploads in development
}));

// CORS Configuration
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
    if (origin === allowedOrigin || origin.endsWith('.vercel.app') || origin.startsWith('http://localhost:')) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-agent-api-key']
}));

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Static uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads folder exists (use /tmp on Vercel read-only filesystem)
import fs from 'fs';
const uploadsDir = process.env.VERCEL ? '/tmp/devstore-uploads' : path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 500, // Higher limit in development
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again after 15 minutes.' }
});
app.use('/api/', limiter);

// APi Root
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to DevStore Full-Stack E-Commerce API Server!' });
});

// Newsletter Subscription Endpoint
app.post('/api/newsletter/subscribe', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ message: 'Please provide a valid email address.' });
  }
  res.status(200).json({ message: 'Subscribed successfully! Thank you for joining our newsletter.' });
});

// Lazy cold-start initialization for serverless (Vercel) & local startup
let initPromise = null;
const initializeServices = async () => {
  if (!initPromise) {
    initPromise = (async () => {
      console.log('Initializing DevStore Server services...');
      const { dbStatus } = await connectDB();
      console.log(`Database Status: MongoDB -> ${dbStatus.mongo}, SQL -> ${dbStatus.sql}`);
      try {
        await syncSQLModels();
        console.log('✅ SQL Schema verified.');
      } catch (sqlErr) {
        console.warn('⚠️ SQL Sync notice:', sqlErr.message);
      }
      await seedDatabase();
    })();
  }
  return initPromise;
};

app.use(async (req, res, next) => {
  try {
    await initializeServices();
    next();
  } catch (err) {
    next(err);
  }
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/prompt', promptRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/brand', brandRoutes);

// Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message, err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'An unexpected server error occurred.',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// App Startup (listen only when not running inside Vercel serverless)
if (!process.env.VERCEL) {
  initializeServices()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`🚀 DevStore Backend running on http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    });
}

export default app;
