import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env';
import { AppError } from '../middleware/errorHandler';

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a backend-only Supabase client authenticated with the service-role key.
 * Never import or expose this module in frontend code.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new AppError(
      503,
      'AUTH_SERVICE_UNCONFIGURED',
      'Supabase authentication service is not configured on the server.',
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return cachedClient;
}

export interface VerifiedJwtClaims {
  id: string;
  email: string;
}

export async function verifySupabaseJwt(token: string): Promise<VerifiedJwtClaims> {
  const client = getSupabaseAdmin();
  const { data, error } = await client.auth.getUser(token);

  if (error || !data.user || !data.user.email) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }

  if (!data.user.email_confirmed_at) {
    throw new AppError(
      403,
      'EMAIL_NOT_CONFIRMED',
      'Email confirmation is required before accessing protected portals.',
    );
  }

  return {
    id: data.user.id,
    email: data.user.email,
  };
}
