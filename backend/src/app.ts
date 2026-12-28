import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { cache } from './config/cache';
import { pool } from './config/db';
import { swaggerDocument } from './config/swagger';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import jobRoutes from './routes/job.routes';
import workerRoutes from './routes/worker.routes';
import bookingRoutes from './routes/booking.routes';
import notificationRoutes from './routes/notification.routes';

export const app = express();

app.use(helmet());
const origins = env.CLIENT_ORIGIN.split(',').map((s) => s.trim());
app.use(
  cors({
    origin: origins.includes('*') ? true : origins,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', async (_req, res) => {
  let dbHealthy = false;
  try {
    await pool.query('SELECT 1');
    dbHealthy = true;
  } catch {
    dbHealthy = false;
  }
  res.status(dbHealthy ? 200 : 503).json({
    status: dbHealthy ? 'ok' : 'degraded',
    database: dbHealthy ? 'connected' : 'disconnected',
    cache: cache.stats(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(errorHandler);
