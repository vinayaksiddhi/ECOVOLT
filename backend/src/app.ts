import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, parseAllowedFrontendOrigins } from './config/env';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import { healthRouter } from './routes/health.routes';
import { apiV1Router } from './routes/index';

export function createApp(): express.Express {
  const app = express();
  const allowedOrigins = parseAllowedFrontendOrigins(env.FRONTEND_URL);

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.replace(/\/+$/, '');
        if (allowedOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_ORIGIN_FORBIDDEN', 'Origin is not permitted by CORS policy.'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/health', healthRouter);
  app.use('/api/v1', apiRateLimiter, apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
