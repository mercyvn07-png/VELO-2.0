import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, featureAuditCatalog, integrationStatus } from './config/env.js';
import antidoxxRoutes from './routes/antidoxx.routes.js';
import authRoutes from './routes/auth.routes.js';
import emergencyRoutes from './routes/emergency.routes.js';
import harassmentRoutes from './routes/harassment.routes.js';
import meshRoutes from './routes/mesh.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import timelineRoutes from './routes/timeline.routes.js';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : [env.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  const sensitiveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'VELO',
      tagline: 'Beyond Physical Safety. Towards Complete Digital Freedom.',
      pillars: [
        'Biometric Distress / SOS Signals',
        'Encrypted Emergency Mesh Networks',
        'Anti-Doxxing Algorithms',
        'AI-Driven Harassment Filtering',
      ],
      integrations: integrationStatus,
      featureAudit: featureAuditCatalog,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', sensitiveLimiter, authRoutes);
  app.use('/api/v1/emergency', sensitiveLimiter, emergencyRoutes);
  app.use('/api/v1/mesh', sensitiveLimiter, meshRoutes);
  app.use('/api/v1/doxx', antidoxxRoutes);
  app.use('/api/v1/harassment', harassmentRoutes);
  app.use('/api/v1/safety', timelineRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled API Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
