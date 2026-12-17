import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().trim().min(1).default('http://localhost:5173'),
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
