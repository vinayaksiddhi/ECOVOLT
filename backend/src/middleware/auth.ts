import type { UserRole } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { prisma } from '../config/prisma';
import { verifySupabaseJwt, type VerifiedJwtClaims } from '../config/supabase';
import type { AuthenticatedUser } from '../types/express';
import { AppError } from './errorHandler';

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token?.trim()) {
    return null;
  }
  return token.trim();
}

export function createVerifyJwtMiddleware(
  verifyToken: (token: string) => Promise<VerifiedJwtClaims> = verifySupabaseJwt,
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Bearer token.');
      }
      const claims = await verifyToken(token);
      req.authClaims = claims;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export interface AuthenticateDeps {
  verifyToken?: (token: string) => Promise<VerifiedJwtClaims>;
  findUserById?: (id: string) => Promise<AuthenticatedUser | null>;
}

async function defaultFindUserById(id: string): Promise<AuthenticatedUser | null> {
  return prisma.user.findUnique({
    where: { id },
    include: {
      profile: true,
      partner: true,
    },
  });
}

export function createAuthenticateMiddleware(deps: AuthenticateDeps = {}): RequestHandler {
  const verifyToken = deps.verifyToken ?? verifySupabaseJwt;
  const findUserById = deps.findUserById ?? defaultFindUserById;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
      }

      const claims = await verifyToken(token);
      req.authClaims = claims;

      const user = await findUserById(claims.id);
      if (!user) {
        throw new AppError(
          401,
          'USER_NOT_SYNCED',
          'Account profile has not been initialized in E-Cycle.',
        );
      }

      if (!user.isActive) {
        throw new AppError(
          403,
          'ACCOUNT_DISABLED',
          'This account has been deactivated. Contact an administrator.',
        );
      }

      req.authUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const verifyJwtOnly = createVerifyJwtMiddleware();
export const authenticate = createAuthenticateMiddleware();

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
        ),
      );
      return;
    }

    next();
  };
}
