import { UserRole } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import {
  cancelDisposalRequest,
  createDisposalRequest,
  getRequestById,
  listCitizenRequests,
} from './requests.service';
import {
  cancelRequestSchema,
  createRequestSchema,
  listMyRequestsQuerySchema,
  requestIdParamsSchema,
  type ListMyRequestsQuery,
} from './requests.validation';

export interface RequestsRouterDeps {
  authenticateMiddleware?: RequestHandler;
  createRequestFn?: typeof createDisposalRequest;
  listMyRequestsFn?: typeof listCitizenRequests;
  getRequestByIdFn?: typeof getRequestById;
  cancelRequestFn?: typeof cancelDisposalRequest;
}

export function createRequestsRouter(deps: RequestsRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const createFn = deps.createRequestFn ?? createDisposalRequest;
  const listMyFn = deps.listMyRequestsFn ?? listCitizenRequests;
  const getByIdFn = deps.getRequestByIdFn ?? getRequestById;
  const cancelFn = deps.cancelRequestFn ?? cancelDisposalRequest;

  router.use(authMw);

  router.post(
    '/',
    sensitiveRateLimiter,
    requireRole(UserRole.CITIZEN),
    (req, _res, next) => {
      if (
        req.body &&
        typeof req.body === 'object' &&
        'status' in req.body &&
        req.body.status !== undefined
      ) {
        next(
          new AppError(
            403,
            'STATUS_OVERRIDE_FORBIDDEN',
            'Request status is controlled by the server lifecycle and cannot be set manually.',
          ),
        );
        return;
      }
      next();
    },
    validateBody(createRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const request = await createFn(req.authUser, req.body);
        res.status(201).json({ request });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/my',
    requireRole(UserRole.CITIZEN),
    validateQuery(listMyRequestsQuerySchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const query = req.query as unknown as ListMyRequestsQuery;
        const result = await listMyFn(req.authUser.id, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/:id', validateParams(requestIdParamsSchema), async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const request = await getByIdFn(req.params.id, req.authUser);
      res.json({ request });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/cancel',
    sensitiveRateLimiter,
    requireRole(UserRole.CITIZEN, UserRole.ADMIN),
    validateParams(requestIdParamsSchema),
    validateBody(cancelRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const request = await cancelFn(req.params.id, req.authUser, req.body);
        res.json({ request });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const requestsRouter = createRequestsRouter();
