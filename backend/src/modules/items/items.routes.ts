import { UserRole } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import {
  createCitizenItem,
  deleteCitizenItem,
  getCitizenItemById,
  listCitizenItems,
} from './items.service';
import {
  createItemSchema,
  itemIdParamsSchema,
  listItemsQuerySchema,
  type ListItemsQuery,
} from './items.validation';

export interface ItemsRouterDeps {
  authenticateMiddleware?: RequestHandler;
  listItemsFn?: typeof listCitizenItems;
  createItemFn?: typeof createCitizenItem;
  getItemByIdFn?: typeof getCitizenItemById;
  deleteItemFn?: typeof deleteCitizenItem;
}

export function createItemsRouter(deps: ItemsRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const listFn = deps.listItemsFn ?? listCitizenItems;
  const createFn = deps.createItemFn ?? createCitizenItem;
  const getByIdFn = deps.getItemByIdFn ?? getCitizenItemById;
  const deleteFn = deps.deleteItemFn ?? deleteCitizenItem;

  router.use(authMw, requireRole(UserRole.CITIZEN));

  router.get('/', validateQuery(listItemsQuerySchema), async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const query = req.query as unknown as ListItemsQuery;
      const result = await listFn(req.authUser.id, query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', sensitiveRateLimiter, validateBody(createItemSchema), async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const item = await createFn(req.authUser.id, req.body);
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', validateParams(itemIdParamsSchema), async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const item = await getByIdFn(req.authUser.id, req.params.id);
      res.json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/:id',
    sensitiveRateLimiter,
    validateParams(itemIdParamsSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        await deleteFn(req.authUser.id, req.params.id);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const itemsRouter = createItemsRouter();
