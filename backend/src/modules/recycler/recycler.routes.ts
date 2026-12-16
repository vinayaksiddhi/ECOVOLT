import { UserRole } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import {
  getRecyclerProfile,
  getRecyclerRequestById,
  listRecyclerRequests,
  listRecyclerSchedules,
  scheduleRecyclerPickup,
  updateRecyclerDisposalRecord,
  updateRecyclerProfile,
  updateRecyclerRequestStatus,
} from './recycler.service';
import {
  listRecyclerRequestsQuerySchema,
  listRecyclerSchedulesQuerySchema,
  recyclerRequestIdParamsSchema,
  schedulePickupSchema,
  updateDisposalRecordSchema,
  updateRecyclerProfileSchema,
  updateRecyclerStatusSchema,
  type ListRecyclerRequestsQuery,
  type ListRecyclerSchedulesQuery,
} from './recycler.validation';

export interface RecyclerRouterDeps {
  authenticateMiddleware?: RequestHandler;
  getProfileFn?: typeof getRecyclerProfile;
  updateProfileFn?: typeof updateRecyclerProfile;
  listRequestsFn?: typeof listRecyclerRequests;
  getRequestByIdFn?: typeof getRecyclerRequestById;
  updateStatusFn?: typeof updateRecyclerRequestStatus;
  updateDisposalRecordFn?: typeof updateRecyclerDisposalRecord;
  schedulePickupFn?: typeof scheduleRecyclerPickup;
  listSchedulesFn?: typeof listRecyclerSchedules;
}

const PRIVILEGED_PARTNER_FIELDS = [
  'verificationStatus',
  'verificationRemarks',
  'verifiedAt',
  'verifiedById',
  'isActive',
  'isDemo',
  'userId',
  'role',
] as const;

export function createRecyclerRouter(deps: RecyclerRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const getProfileFn = deps.getProfileFn ?? getRecyclerProfile;
  const updateProfileFn = deps.updateProfileFn ?? updateRecyclerProfile;
  const listRequestsFn = deps.listRequestsFn ?? listRecyclerRequests;
  const getRequestByIdFn = deps.getRequestByIdFn ?? getRecyclerRequestById;
  const updateStatusFn = deps.updateStatusFn ?? updateRecyclerRequestStatus;
  const updateDisposalRecordFn = deps.updateDisposalRecordFn ?? updateRecyclerDisposalRecord;
  const schedulePickupFn = deps.schedulePickupFn ?? scheduleRecyclerPickup;
  const listSchedulesFn = deps.listSchedulesFn ?? listRecyclerSchedules;

  router.use(authMw, requireRole(UserRole.RECYCLER));

  router.get('/profile', async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const partner = await getProfileFn(req.authUser);
      res.json({ partner });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/profile',
    sensitiveRateLimiter,
    (req, _res, next) => {
      if (req.body && typeof req.body === 'object') {
        const bodyRecord = req.body as Record<string, unknown>;
        const attempted = PRIVILEGED_PARTNER_FIELDS.filter(
          (key) => key in bodyRecord && bodyRecord[key] !== undefined,
        );
        if (attempted.length > 0) {
          next(
            new AppError(
              403,
              'FORBIDDEN',
              `Cannot modify privileged partner verification or account fields (${attempted.join(', ')}).`,
            ),
          );
          return;
        }
      }
      next();
    },
    validateBody(updateRecyclerProfileSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const partner = await updateProfileFn(req.authUser, req.body);
        res.json({ partner });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/requests',
    validateQuery(listRecyclerRequestsQuerySchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const query = req.query as unknown as ListRecyclerRequestsQuery;
        const result = await listRequestsFn(req.authUser, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/requests/:id',
    validateParams(recyclerRequestIdParamsSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const request = await getRequestByIdFn(req.params.id, req.authUser);
        res.json({ request });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/requests/:id/status',
    sensitiveRateLimiter,
    validateParams(recyclerRequestIdParamsSchema),
    validateBody(updateRecyclerStatusSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const request = await updateStatusFn(req.params.id, req.authUser, req.body);
        res.json({
          request,
          statusHistory: request.statusHistory,
          disposalRecord: request.disposalRecord,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/requests/:id/disposal-record',
    sensitiveRateLimiter,
    validateParams(recyclerRequestIdParamsSchema),
    validateBody(updateDisposalRecordSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const request = await updateDisposalRecordFn(req.params.id, req.authUser, req.body);
        res.json({
          request,
          disposalRecord: request.disposalRecord,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/requests/:id/schedule',
    sensitiveRateLimiter,
    validateParams(recyclerRequestIdParamsSchema),
    validateBody(schedulePickupSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const result = await schedulePickupFn(req.params.id, req.authUser, req.body);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/schedules',
    validateQuery(listRecyclerSchedulesQuerySchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const query = req.query as unknown as ListRecyclerSchedulesQuery;
        const result = await listSchedulesFn(req.authUser, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const recyclerRouter = createRecyclerRouter();
