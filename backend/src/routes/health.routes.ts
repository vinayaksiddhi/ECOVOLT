import { Router } from 'express';
import { checkDatabaseHealth } from '../config/prisma';
import { env, isSupabaseConfigured } from '../config/env';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const database = await checkDatabaseHealth();
  const isDbFailure = database.status === 'disconnected';

  res.status(isDbFailure ? 503 : 200).json({
    status: isDbFailure ? 'degraded' : 'ok',
    service: 'ecycle-backend',
    environment: env.NODE_ENV,
    database: database.status,
    supabaseConfigured: isSupabaseConfigured(),
    timestamp: new Date().toISOString(),
  });
});
