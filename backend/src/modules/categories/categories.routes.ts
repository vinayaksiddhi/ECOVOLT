import { Router } from 'express';
import { validateParams, validateQuery } from '../../middleware/validate';
import { getCategoryBySlug, listCategories } from './categories.service';
import {
  categorySlugParamsSchema,
  listCategoriesQuerySchema,
  type ListCategoriesQuery,
} from './categories.validation';

export interface CategoriesRouterDeps {
  listCategoriesFn?: typeof listCategories;
  getCategoryBySlugFn?: typeof getCategoryBySlug;
}

export function createCategoriesRouter(deps: CategoriesRouterDeps = {}): Router {
  const router = Router();
  const listFn = deps.listCategoriesFn ?? listCategories;
  const getBySlugFn = deps.getCategoryBySlugFn ?? getCategoryBySlug;

  router.get('/', validateQuery(listCategoriesQuerySchema), async (req, res, next) => {
    try {
      const query = req.query as unknown as ListCategoriesQuery;
      const categories = await listFn(query);
      res.json({ categories });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:slug', validateParams(categorySlugParamsSchema), async (req, res, next) => {
    try {
      const category = await getBySlugFn(req.params.slug);
      res.json({ category });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const categoriesRouter = createCategoriesRouter();
