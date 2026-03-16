import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { requireAuth } from './middleware/auth';
import ticketRoutes from './routes/tickets';
import technicianRoutes from './routes/technicians';
import intakeRoutes from './routes/intake';
import analyticsRoutes from './routes/analytics';
import knowledgeBaseRoutes from './routes/knowledgeBase';
import settingsRoutes from './routes/settings';
import reviewRoutes from './routes/review';

const app = express();
const PORT = process.env.PORT ?? 3001;
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/fixo';

// Middleware
const CORS_ORIGINS: (string | RegExp)[] = [
  'http://localhost:5173',
  ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
];

app.use(cors({
  origin: CORS_ORIGINS,
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));

// Public routes
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Silence Chrome DevTools probe (Chrome 129+ hits this automatically)
app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
  res.json({});
});

// Intake routes use mixed auth (API key + Clerk) — handles its own middleware
// Mounted at /api so that /api/intake and /api/simulate-email both resolve
app.use('/api', intakeRoutes);

// Authenticated routes — requireAuth applied at the router level
app.use('/api/tickets', requireAuth, ticketRoutes);
app.use('/api/technicians', requireAuth, technicianRoutes);
app.use('/api/analytics', requireAuth, analyticsRoutes);
app.use('/api/knowledge-base', requireAuth, knowledgeBaseRoutes);
app.use('/api/settings', requireAuth, settingsRoutes);
app.use('/api/review', requireAuth, reviewRoutes);

// Connect to MongoDB and start server
async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[DB] Connected to MongoDB');

    const server = app.listen(PORT, () => {
      console.log(`[Server] Fixo API running on http://localhost:${PORT}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log('[Server] Shutting down...');
      server.close();
      await mongoose.disconnect();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

start();
