import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import swaggerUi from 'swagger-ui-express';
import { pinoHttp } from 'pino-http';
import { APP_TIMEZONE } from '@ijtema/shared';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { UPLOADS_DIR } from './config/cloudinary.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { publicRouter } from './routes/publicRoutes.js';
import { getRobotsTxt, getSitemapXml } from './controllers/publicController.js';
import { asyncHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = [env.websiteUrl, env.adminUrl, 'http://localhost:5173', 'http://localhost:5174'];
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.nodeEnv !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      timezone: APP_TIMEZONE,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      timezone: APP_TIMEZONE,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.get('/sitemap.xml', asyncHandler(getSitemapXml));
  app.get('/robots.txt', getRobotsTxt);

  app.use('/api/v1', apiRateLimiter, publicRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'ROUTE_NOT_FOUND',
      message: 'API endpoint not found',
    });
  });

  app.use(errorHandler);
  return app;
}
