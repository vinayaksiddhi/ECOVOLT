import { Router } from 'express';
import { validateParams, validateQuery } from '../../middleware/validate';
import { getPublicPartnerById, listPublicPartners } from './partners.service';
import {
  listPartnersQuerySchema,
  partnerIdParamsSchema,
  type ListPartnersQuery,
} from './partners.validation';

export interface PartnersRouterDeps {
  listPartnersFn?: typeof listPublicPartners;
  getPartnerByIdFn?: typeof getPublicPartnerById;
}

export function createPartnersRouter(deps: PartnersRouterDeps = {}): Router {
  const router = Router();
  const listFn = deps.listPartnersFn ?? listPublicPartners;
  const getByIdFn = deps.getPartnerByIdFn ?? getPublicPartnerById;

  router.get('/', validateQuery(listPartnersQuerySchema), async (req, res, next) => {
    try {
      const query = req.query as unknown as ListPartnersQuery;
      const result = await listFn(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', validateParams(partnerIdParamsSchema), async (req, res, next) => {
    try {
      const partner = await getByIdFn(req.params.id);
      res.json({ partner });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const partnersRouter = createPartnersRouter();
