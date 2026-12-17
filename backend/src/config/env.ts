import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().trim().min(1).default('http://localhost:5173'),
  APP_URL: z.string().trim().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  SUPABASE_STORAGE_BUCKET: z.string().default('ewaste-images'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function parseAllowedFrontendOrigins(frontendUrlConfig: string): string[] {
  return frontendUrlConfig
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0 && origin !== '*');
}

export function isLocalhostOrigin(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(url.trim().replace(/\/+$/, ''));
}

/**
 * Resolves the canonical frontend URL used in Supabase email invite / recovery links.
 * Uses APP_URL when explicitly set, otherwise falls back to the first allowed FRONTEND_URL origin.
 * In production, refuses localhost/wildcard URLs so emails never route users to localhost.
 */
export function resolveAuthRedirectUrl(
  path = '/reset-password',
  config: { NODE_ENV?: string; FRONTEND_URL: string; APP_URL?: string } = env,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const explicitAppUrl = config.APP_URL?.trim().replace(/\/+$/, '');
  const primaryOrigin =
    explicitAppUrl || parseAllowedFrontendOrigins(config.FRONTEND_URL)[0] || '';

  if (!primaryOrigin) {
    throw new Error('FRONTEND_URL or APP_URL must specify a valid origin for auth redirects.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(primaryOrigin);
  } catch {
    throw new Error(`Invalid APP_URL / FRONTEND_URL origin configured: ${primaryOrigin}`);
  }

  const origin = `${parsedUrl.protocol}//${parsedUrl.host}`;
  if (config.NODE_ENV === 'production' && isLocalhostOrigin(origin)) {
    throw new Error(
      'Production auth redirect URL cannot point to localhost. Configure APP_URL or FRONTEND_URL with your deployed domain.',
    );
  }

  return `${origin}${normalizedPath}`;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    env.DATABASE_URL &&
      !env.DATABASE_URL.includes('YOUR_PASSWORD') &&
      !env.DATABASE_URL.includes('YOUR_PROJECT_REF'),
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    env.SUPABASE_URL &&
      env.SUPABASE_SERVICE_ROLE_KEY &&
      !env.SUPABASE_URL.includes('YOUR_PROJECT_REF'),
  );
}
