import { Router } from 'express';
import { adminRouter } from '../modules/admin/admin.routes';
import { authRouter } from '../modules/auth/auth.routes';
import { categoriesRouter } from '../modules/categories/categories.routes';
import { itemsRouter } from '../modules/items/items.routes';
import { notificationsRouter } from '../modules/notifications/notifications.routes';
import { partnersRouter } from '../modules/partners/partners.routes';
import { recyclerRouter } from '../modules/recycler/recycler.routes';
import { requestsRouter } from '../modules/requests/requests.routes';
import { uploadsRouter } from '../modules/uploads/uploads.routes';

export const apiV1Router = Router();

apiV1Router.get('/', (_req, res) => {
  res.json({
    name: 'E-Cycle API',
    version: 'v1',
    status: 'operational',
    phase: 'Phase 5 - Admin Portal & Analytics',
  });
});

apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/categories', categoriesRouter);
apiV1Router.use('/items', itemsRouter);
apiV1Router.use('/notifications', notificationsRouter);
apiV1Router.use('/partners', partnersRouter);
apiV1Router.use('/recycler', recyclerRouter);
apiV1Router.use('/requests', requestsRouter);
apiV1Router.use('/uploads', uploadsRouter);
