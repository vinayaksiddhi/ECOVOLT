import type { AppUser, UserProfile } from '../types/auth';
import type { EwasteCategory } from '../types/category';
import type {
  PaginatedPartnersResponse,
  PartnerListFilters,
  PublicPartner,
} from '../types/partner';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

const BACKEND_ROOT_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  database: 'connected' | 'not_configured' | 'disconnected';
  supabaseConfigured: boolean;
  timestamp: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions extends RequestInit {
  accessToken?: string | null;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { accessToken, headers, ...init } = options;
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  const response = await fetch(url, {
    ...init,
    headers: {
      ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errPayload = data?.error;
    throw new ApiError(
      response.status,
      errPayload?.code ?? 'REQUEST_FAILED',
      errPayload?.message ?? `Request failed with status ${response.status}`,
      errPayload?.details,
    );
  }

  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${BACKEND_ROOT_URL}/health`);
  const data = await response.json();
  if (!response.ok && !data?.service) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return data as HealthResponse;
}

export interface SyncProfilePayload {
  fullName: string;
  phone?: string;
  city?: string;
  state?: string;
}

export async function syncCitizenProfile(
  accessToken: string,
  payload: SyncProfilePayload,
): Promise<{ user: AppUser }> {
  return apiRequest<{ user: AppUser }>('/auth/sync-profile', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function fetchCurrentUser(accessToken: string): Promise<{ user: AppUser }> {
  return apiRequest<{ user: AppUser }>('/auth/me', {
    method: 'GET',
    accessToken,
  });
}

export async function updateMyProfile(
  accessToken: string,
  payload: Partial<SyncProfilePayload & { addressLine?: string; postalCode?: string }>,
): Promise<{ profile: UserProfile }> {
  return apiRequest<{ profile: UserProfile }>('/auth/profile', {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export interface CategoryListFilters {
  search?: string;
  batteryOnly?: boolean;
}

export async function fetchCategories(
  filters: CategoryListFilters = {},
): Promise<{ categories: EwasteCategory[] }> {
  const params = new URLSearchParams({ activeOnly: 'true' });
  if (filters.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  if (filters.batteryOnly !== undefined) {
    params.set('batteryOnly', String(filters.batteryOnly));
  }
  return apiRequest<{ categories: EwasteCategory[] }>(`/categories?${params.toString()}`);
}

export async function fetchCategoryBySlug(slug: string): Promise<{ category: EwasteCategory }> {
  return apiRequest<{ category: EwasteCategory }>(`/categories/${encodeURIComponent(slug)}`);
}

export function buildPartnerQueryString(filters: PartnerListFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.city?.trim()) params.set('city', filters.city.trim());
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.pickup) params.set('pickup', 'true');
  if (filters.dropoff) params.set('dropoff', 'true');
  params.set('verifiedOnly', String(filters.verifiedOnly ?? true));
  params.set('includeDemo', String(filters.includeDemo ?? true));
  return params.toString();
}

export async function fetchPartners(
  filters: PartnerListFilters = {},
): Promise<PaginatedPartnersResponse> {
  const qs = buildPartnerQueryString(filters);
  return apiRequest<PaginatedPartnersResponse>(`/partners?${qs}`);
}

export async function fetchPartnerById(id: string): Promise<{ partner: PublicPartner }> {
  return apiRequest<{ partner: PublicPartner }>(`/partners/${encodeURIComponent(id)}`);
}
