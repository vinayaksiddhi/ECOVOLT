import { UserRole } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import { provisionAdminSchema } from './bootstrapAdmin';
import {
  createAdminCategory,
  getAdminAnalytics,
  getAdminSystemStatus,
  listAdminCategories,
  listAdminDisposalRecords,
  listAdminPartners,
  listAdminRequests,
  listAdminUsers,
  provisionAdminAccount,
  provisionRecyclerAccount,
  resendAdminUserInvite,
  updateAdminCategory,
  updateAdminUserStatus,
  verifyAdminPartner,
} from './admin.service';
import {
  createCategorySchema,
  listAdminCategoriesQuerySchema,
  listAdminDisposalRecordsQuerySchema,
  listAdminPartnersQuerySchema,
  listAdminRequestsQuerySchema,
  listAdminUsersQuerySchema,
  provisionRecyclerSchema,
  updateAdminUserStatusSchema,
  updateCategorySchema,
  uuidParamSchema,
  verifyPartnerSchema,
  type ListAdminCategoriesQuery,
  type ListAdminDisposalRecordsQuery,
  type ListAdminPartnersQuery,
  type ListAdminRequestsQuery,
  type ListAdminUsersQuery,
} from './admin.validation';

export interface AdminRouterDeps {
  authenticateMiddleware?: RequestHandler;
  listUsersFn?: typeof listAdminUsers;
  updateUserStatusFn?: typeof updateAdminUserStatus;
  listPartnersFn?: typeof listAdminPartners;
  provisionAdminFn?: typeof provisionAdminAccount;
  provisionRecyclerFn?: typeof provisionRecyclerAccount;
  resendInviteFn?: typeof resendAdminUserInvite;
  verifyPartnerFn?: typeof verifyAdminPartner;
  listCategoriesFn?: typeof listAdminCategories;
  createCategoryFn?: typeof createAdminCategory;
  updateCategoryFn?: typeof updateAdminCategory;
  listRequestsFn?: typeof listAdminRequests;
  listDisposalRecordsFn?: typeof listAdminDisposalRecords;
  getAnalyticsFn?: typeof getAdminAnalytics;
  getSystemStatusFn?: typeof getAdminSystemStatus;
}

export function createAdminRouter(deps: AdminRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const listUsersFn = deps.listUsersFn ?? listAdminUsers;
  const updateUserStatusFn = deps.updateUserStatusFn ?? updateAdminUserStatus;
  const listPartnersFn = deps.listPartnersFn ?? listAdminPartners;
  const provisionAdminFn = deps.provisionAdminFn ?? provisionAdminAccount;
  const provisionRecyclerFn = deps.provisionRecyclerFn ?? provisionRecyclerAccount;
  const resendInviteFn = deps.resendInviteFn ?? resendAdminUserInvite;
  const verifyPartnerFn = deps.verifyPartnerFn ?? verifyAdminPartner;
  const listCategoriesFn = deps.listCategoriesFn ?? listAdminCategories;
  const createCategoryFn = deps.createCategoryFn ?? createAdminCategory;
  const updateCategoryFn = deps.updateCategoryFn ?? updateAdminCategory;
  const listRequestsFn = deps.listRequestsFn ?? listAdminRequests;
  const listDisposalRecordsFn = deps.listDisposalRecordsFn ?? listAdminDisposalRecords;
  const getAnalyticsFn = deps.getAnalyticsFn ?? getAdminAnalytics;
  const getSystemStatusFn = deps.getSystemStatusFn ?? getAdminSystemStatus;

  router.use(authMw, requireRole(UserRole.ADMIN));

  router.get('/users', validateQuery(listAdminUsersQuerySchema), async (req, res, next) => {
    try {
      const query = req.query as unknown as ListAdminUsersQuery;
      const result = await listUsersFn(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/users/:id/status',
    sensitiveRateLimiter,
    validateParams(uuidParamSchema),
    validateBody(updateAdminUserStatusSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const result = await updateUserStatusFn(req.params.id, req.authUser, req.body);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/users/:id/resend-invite',
    sensitiveRateLimiter,
    validateParams(uuidParamSchema),
    async (req, res, next) => {
      try {
        const result = await resendInviteFn(req.params.id);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/partners',
    validateQuery(listAdminPartnersQuerySchema),
    async (req, res, next) => {
      try {
        const query = req.query as unknown as ListAdminPartnersQuery;
        const result = await listPartnersFn(query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/admins',
    sensitiveRateLimiter,
    validateBody(provisionAdminSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const result = await provisionAdminFn(req.authUser, req.body);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/recyclers',
    sensitiveRateLimiter,
    validateBody(provisionRecyclerSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const result = await provisionRecyclerFn(req.authUser, req.body);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/partners/:id/verify',
    sensitiveRateLimiter,
    validateParams(uuidParamSchema),
    validateBody(verifyPartnerSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const result = await verifyPartnerFn(req.params.id, req.authUser, req.body);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/categories',
    validateQuery(listAdminCategoriesQuerySchema),
    async (req, res, next) => {
      try {
        const query = req.query as unknown as ListAdminCategoriesQuery;
        const result = await listCategoriesFn(query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/categories',
    sensitiveRateLimiter,
    validateBody(createCategorySchema),
    async (req, res, next) => {
      try {
        const result = await createCategoryFn(req.body);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/categories/:id',
    sensitiveRateLimiter,
    validateParams(uuidParamSchema),
    validateBody(updateCategorySchema),
    async (req, res, next) => {
      try {
        const result = await updateCategoryFn(req.params.id, req.body);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/requests',
    validateQuery(listAdminRequestsQuerySchema),
    async (req, res, next) => {
      try {
        const query = req.query as unknown as ListAdminRequestsQuery;
        const result = await listRequestsFn(query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/disposal-records',
    validateQuery(listAdminDisposalRecordsQuerySchema),
    async (req, res, next) => {
      try {
        const query = req.query as unknown as ListAdminDisposalRecordsQuery;
        const result = await listDisposalRecordsFn(query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/analytics', async (_req, res, next) => {
    try {
      const analytics = await getAnalyticsFn();
      res.json(analytics);
    } catch (err) {
      next(err);
    }
  });

  router.get('/system-status', async (_req, res, next) => {
    try {
      const status = await getSystemStatusFn();
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const adminRouter = createAdminRouter();
