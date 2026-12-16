import { UserRole } from '@prisma/client';
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { authenticate, requireRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { sensitiveRateLimiter } from '../../middleware/rateLimiter';
import { MAX_IMAGE_SIZE_BYTES, uploadValidatedItemImage } from './uploads.service';

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
}).single('image');

function handleMulterUpload(req: Request, res: Response, next: NextFunction): void {
  uploadMiddleware(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(413, 'FILE_TOO_LARGE', 'Image file exceeds the 5 MB maximum size limit.'),
        );
        return;
      }
      next(new AppError(400, 'UPLOAD_ERROR', err.message));
      return;
    }

    next(err);
  });
}

export interface UploadsRouterDeps {
  authenticateMiddleware?: RequestHandler;
  uploadImageFn?: typeof uploadValidatedItemImage;
}

export function createUploadsRouter(deps: UploadsRouterDeps = {}): Router {
  const router = Router();
  const authMw = deps.authenticateMiddleware ?? authenticate;
  const uploadFn = deps.uploadImageFn ?? uploadValidatedItemImage;

  router.post(
    '/item-image',
    sensitiveRateLimiter,
    authMw,
    requireRole(UserRole.CITIZEN, UserRole.ADMIN),
    handleMulterUpload,
    async (req, res, next) => {
      try {
        if (!req.authUser) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
        }

        if (!req.file) {
          throw new AppError(400, 'MISSING_FILE', 'No image file provided in "image" field.');
        }

        const result = await uploadFn(req.authUser.id, {
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          size: req.file.size,
        });

        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const uploadsRouter = createUploadsRouter();
