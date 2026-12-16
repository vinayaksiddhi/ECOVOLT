import { PrismaClient } from '@prisma/client';
import { env, isDatabaseConfigured } from './env';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export type DatabaseHealthResult =
  | { status: 'connected' }
  | { status: 'not_configured' }
  | { status: 'disconnected'; message: string };

/**
 * Checks PostgreSQL connectivity using a lightweight SELECT 1 query.
 * Reports `not_configured` honestly when DATABASE_URL is absent.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthResult> {
  if (!isDatabaseConfigured()) {
    return { status: 'not_configured' };
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'connected' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database error';
    return { status: 'disconnected', message };
  }
}
