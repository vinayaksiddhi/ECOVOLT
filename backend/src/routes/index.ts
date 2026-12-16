import { Router } from 'express';

export const apiV1Router = Router();

apiV1Router.get('/', (_req, res) => {
  res.json({
    name: 'E-Cycle API',
    version: 'v1',
    status: 'operational',
    phase: 'Phase 1 - Project Foundation',
  });
});
