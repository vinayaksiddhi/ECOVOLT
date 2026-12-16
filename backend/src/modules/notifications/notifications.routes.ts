import { Router, type RequestHandler } from 'express';
import { authenticate } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateParams, validateQuery } from '../../middleware/validate';
import {
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service';
import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema,
  type ListNotificationsQuery,
} from './notifications.validation';

export interface NotificationsRouterDeps {
  authenticateMiddleware?: RequestHandler;
  listFn?: typeof listUserNotifications;
  unreadCountFn?: typeof getUnreadNotificationCount;
  markReadFn?: typeof markNotificationRead;
  markAllReadFn?: typeof markAllNotificationsRead;
}

export function createNotificationsRouter(deps: NotificationsRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const listFn = deps.listFn ?? listUserNotifications;
  const unreadCountFn = deps.unreadCountFn ?? getUnreadNotificationCount;
  const markReadFn = deps.markReadFn ?? markNotificationRead;
  const markAllReadFn = deps.markAllReadFn ?? markAllNotificationsRead;

  router.use(authMw);

  router.get('/', validateQuery(listNotificationsQuerySchema), async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const query = req.query as unknown as ListNotificationsQuery;
      const result = await listFn(req.authUser.id, query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/unread-count', async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const unreadCount = await unreadCountFn(req.authUser.id);
      res.json({ unreadCount });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/read-all', sensitiveRateLimiter, async (req, res, next) => {
    try {
      if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      const result = await markAllReadFn(req.authUser.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/read',
    sensitiveRateLimiter,
    validateParams(notificationIdParamsSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        const notification = await markReadFn(req.authUser.id, req.params.id);
        res.json({ notification });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const notificationsRouter = createNotificationsRouter();
