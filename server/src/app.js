import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config.js';
import { publishChange } from './lib/events.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRoutes } from './routes/index.js';

/** Builds the Express app from ready-made services (so tests can pass fake ones). */
export function createApp(services, { databaseReady = false, ping = null } = {}) {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, allowedHeaders: ['Content-Type', 'X-Device-Id', 'X-Admin-Key'] }));
  // photo uploads are bigger than ordinary requests (the survey page shrinks them first)
  app.use(['/api/admin/lanes/:id/photos', '/api/lanes/:id/photos/suggest'], express.json({ limit: '900kb' }));
  app.use(express.json({ limit: '50kb' }));

  // for uptime monitors: 200 when the API (and the database, if there is one) answers, 503 when the database does not
  app.get('/health', async (req, res) => {
    if (!databaseReady) return res.json({ status: 'ok', database: 'not connected yet' });
    try {
      await ping?.();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'unreachable' });
    }
  });

  // basic protection against a script hammering the API (QR scans from far away are limited more strictly in production)
  app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: config.rateLimitPerMin, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute.' } } }));
  // every successful change (park, leave, report, pause ...) nudges the open live screens
  app.use('/api', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'OPTIONS') res.on('finish', () => res.statusCode < 400 && publishChange());
    next();
  });
  app.use('/api', apiRoutes(services));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
