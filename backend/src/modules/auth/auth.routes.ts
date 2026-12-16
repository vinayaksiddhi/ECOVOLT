import { Router, type RequestHandler } from 'express';
import { authenticate, verifyJwtOnly } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { validateBody } from '../../middleware/validate';
import { syncCitizenProfile, updateUserProfile } from './auth.service';
import { syncProfileSchema, updateProfileSchema } from './auth.validation';

export interface AuthRouterDeps {
  verifyJwtMiddleware?: RequestHandler;
  authenticateMiddleware?: RequestHandler;
  syncProfile?: typeof syncCitizenProfile;
  updateProfile?: typeof updateUserProfile;
}

export function createAuthRouter(deps: AuthRouterDeps = {}): Router {
  const router = Router();
  const verifyJwt = deps.verifyJwtMiddleware ?? verifyJwtOnly;
  const authGuard = deps.authenticateMiddleware ?? authenticate;
  const syncProfileFn = deps.syncProfile ?? syncCitizenProfile;
  const updateProfileFn = deps.updateProfile ?? updateUserProfile;

  router.post(
    '/sync-profile',
    sensitiveRateLimiter,
    verifyJwt,
    (req, _res, next) => {
      if (
        req.body &&
        typeof req.body === 'object' &&
        'role' in req.body &&
        req.body.role !== undefined &&
        req.body.role !== 'CITIZEN'
      ) {
        next(
          new AppError(
            403,
            'ROLE_ESCALATION_FORBIDDEN',
            'Public registration cannot assign elevated privileges.',
          ),
        );
        return;
      }
      next();
    },
    validateBody(syncProfileSchema),
    async (req, res, next) => {
      try {
        if (!req.authClaims) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication claims missing.');
        }
        const existedBefore = Boolean(req.authUser);
        const user = await syncProfileFn(req.authClaims, req.body);
        res.status(existedBefore ? 200 : 201).json({ user });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/me', authGuard, (req, res) => {
    res.json({ user: req.authUser });
  });

  router.patch(
    '/profile',
    sensitiveRateLimiter,
    authGuard,
    (req, _res, next) => {
      if (req.body && typeof req.body === 'object') {
        const forbiddenFields = ['role', 'isActive', 'isDemo', 'verificationStatus'];
        const attempted = forbiddenFields.filter(
          (key) => key in req.body && (req.body as Record<string, unknown>)[key] !== undefined,
        );
        if (attempted.length > 0) {
          next(
            new AppError(
              403,
              'FORBIDDEN',
              `Cannot modify privileged account fields (${attempted.join(', ')}).`,
            ),
          );
          return;
        }
      }
      next();
    },
    validateBody(updateProfileSchema),
    async (req, res, next) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        }
        const profile = await updateProfileFn(
          req.authUser.id,
          req.authUser.profile?.fullName ?? req.authUser.email,
          req.body,
        );
        res.json({ profile });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const authRouter = createAuthRouter();
