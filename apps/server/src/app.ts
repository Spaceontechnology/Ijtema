import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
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
import { getLlmsTxt, getMcpServerCard, getRobotsTxt, getSitemapXml } from './controllers/publicController.js';
import { asyncHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/AppError.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const devOrigins =
    env.nodeEnv === 'production'
      ? []
      : [
          'http://localhost:5173',
          'http://localhost:5174',
          'http://127.0.0.1:5173',
          'http://127.0.0.1:5174',
        ];
  const allowedOrigins = Array.from(
    new Set(
      [env.websiteUrl, env.adminUrl, env.publicSiteUrl, ...env.corsOrigins, ...devOrigins].filter(
        Boolean,
      ),
    ),
  );

  const isPrivateLanOrigin = (origin: string) =>
    env.nodeEnv !== 'production' &&
    /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(
      origin,
    );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || isPrivateLanOrigin(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'Origin not allowed by CORS policy', 'CORS_FORBIDDEN'));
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

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      },
    }),
  );

  const healthHandler = (_req: express.Request, res: express.Response) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'ok' : 'degraded',
      timezone: APP_TIMEZONE,
      db: {
        connected: dbConnected,
        readyState: mongoose.connection.readyState,
      },
      timestamp: new Date().toISOString(),
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.get('/sitemap.xml', asyncHandler(getSitemapXml));
  app.get('/robots.txt', getRobotsTxt);
  app.get('/llms.txt', asyncHandler(getLlmsTxt));
  app.get('/.well-known/mcp/server-card.json', getMcpServerCard);

  const noStoreHeaders: express.RequestHandler = (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  };

  app.use('/api/v1', apiRateLimiter, publicRouter);
  app.use('/api/v1/auth', noStoreHeaders, authRouter);
  app.use('/api/v1/admin', noStoreHeaders, adminRouter);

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
