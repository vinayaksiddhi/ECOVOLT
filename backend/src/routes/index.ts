import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes';

export const apiV1Router = Router();

apiV1Router.get('/', (_req, res) => {
  res.json({
    name: 'E-Cycle API',
    version: 'v1',
    status: 'operational',
    phase: 'Phase 2 - Database & Authentication',
  });
});

apiV1Router.use('/auth', authRouter);
