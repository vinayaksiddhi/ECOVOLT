import type { AppUser, UserProfile, UserRole } from '../types/auth';
import type {
  AdminAnalyticsResponse,
  AdminCategoryRow,
  AdminSystemStatusResponse,
  AdminUserRow,
  AdminPartnerRow,
  CreateAdminCategoryPayload,
  InviteAdminPayload,
  PaginatedAdminDisposalRecordsResponse,
  PaginatedAdminPartnersResponse,
  PaginatedAdminRequestsResponse,
  PaginatedAdminUsersResponse,
  ProvisionAdminResponse,
  ProvisionRecyclerPayload,
  ResendInviteResponse,
  UpdateAdminCategoryPayload,
  VerifyPartnerPayload,
} from '../types/admin';
import type { EwasteCategory } from '../types/category';
import type { DisposalOutcome } from '../types/request';
import type { PartnerVerificationStatus } from '../types/partner';
import type {
  CreateItemPayload,
  EwasteItem,
  PaginatedItemsResponse,
  UploadItemImageResponse,
} from '../types/item';
import type {
  NotificationItem,
  PaginatedNotificationsResponse,
} from '../types/notification';
import type {
  PaginatedPartnersResponse,
  PartnerListFilters,
  PublicPartner,
  RecyclerPartnerProfile,
  UpdateRecyclerProfilePayload,
} from '../types/partner';
import type {
  CollectionMode,
  CreateRequestPayload,
  DisposalRecordDto,
  DisposalRequest,
  PaginatedRecyclerRequestsResponse,
  PaginatedRecyclerSchedulesResponse,
  PaginatedRequestsResponse,
  PickupScheduleDto,
  RecyclerDisposalRequest,
  RequestStatus,
  SchedulePickupPayload,
  ScheduleStatus,
  StatusHistoryEntry,
  UpdateDisposalRecordPayload,
  UpdateRecyclerStatusPayload,
} from '../types/request';

const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/+$/, '');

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

export async function uploadItemImage(
  accessToken: string,
  file: File,
): Promise<UploadItemImageResponse> {
  const formData = new FormData();
  formData.append('image', file);
  return apiRequest<UploadItemImageResponse>('/uploads/item-image', {
    method: 'POST',
    accessToken,
    body: formData,
  });
}

export async function fetchMyItems(
  accessToken: string,
  params: { page?: number; limit?: number; categoryId?: string } = {},
): Promise<PaginatedItemsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.categoryId) qs.set('categoryId', params.categoryId);
  const query = qs.toString();
  return apiRequest<PaginatedItemsResponse>(`/items${query ? `?${query}` : ''}`, {
    method: 'GET',
    accessToken,
  });
}

export async function createEwasteItem(
  accessToken: string,
  payload: CreateItemPayload,
): Promise<{ item: EwasteItem }> {
  return apiRequest<{ item: EwasteItem }>('/items', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function fetchItemById(
  accessToken: string,
  id: string,
): Promise<{ item: EwasteItem }> {
  return apiRequest<{ item: EwasteItem }>(`/items/${encodeURIComponent(id)}`, {
    method: 'GET',
    accessToken,
  });
}

export async function deleteEwasteItem(accessToken: string, id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/items/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      data?.error?.code ?? 'DELETE_FAILED',
      data?.error?.message ?? `Delete failed with status ${response.status}`,
    );
  }
}

export async function createDisposalRequest(
  accessToken: string,
  payload: CreateRequestPayload,
): Promise<{ request: DisposalRequest }> {
  return apiRequest<{ request: DisposalRequest }>('/requests', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function fetchMyRequests(
  accessToken: string,
  params: { page?: number; limit?: number; status?: RequestStatus } = {},
): Promise<PaginatedRequestsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  const query = qs.toString();
  return apiRequest<PaginatedRequestsResponse>(`/requests/my${query ? `?${query}` : ''}`, {
    method: 'GET',
    accessToken,
  });
}

export async function fetchRequestById(
  accessToken: string,
  id: string,
): Promise<{ request: DisposalRequest }> {
  return apiRequest<{ request: DisposalRequest }>(`/requests/${encodeURIComponent(id)}`, {
    method: 'GET',
    accessToken,
  });
}

export async function cancelDisposalRequest(
  accessToken: string,
  id: string,
  reason?: string,
): Promise<{ request: DisposalRequest }> {
  return apiRequest<{ request: DisposalRequest }>(
    `/requests/${encodeURIComponent(id)}/cancel`,
    {
      method: 'POST',
      accessToken,
      body: JSON.stringify({ reason: reason?.trim() || undefined }),
    },
  );
}

export async function fetchNotifications(
  accessToken: string,
  params: { page?: number; limit?: number; unreadOnly?: boolean } = {},
): Promise<PaginatedNotificationsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.unreadOnly) qs.set('unreadOnly', 'true');
  const query = qs.toString();
  return apiRequest<PaginatedNotificationsResponse>(
    `/notifications${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      accessToken,
    },
  );
}

export async function fetchUnreadNotificationCount(
  accessToken: string,
): Promise<{ unreadCount: number }> {
  return apiRequest<{ unreadCount: number }>('/notifications/unread-count', {
    method: 'GET',
    accessToken,
  });
}

export async function markNotificationAsRead(
  accessToken: string,
  id: string,
): Promise<{ notification: NotificationItem }> {
  return apiRequest<{ notification: NotificationItem }>(
    `/notifications/${encodeURIComponent(id)}/read`,
    {
      method: 'PATCH',
      accessToken,
    },
  );
}

export async function markAllNotificationsAsRead(
  accessToken: string,
): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/notifications/read-all', {
    method: 'PATCH',
    accessToken,
  });
}

export async function fetchRecyclerProfile(
  accessToken: string,
): Promise<{ partner: RecyclerPartnerProfile }> {
  return apiRequest<{ partner: RecyclerPartnerProfile }>('/recycler/profile', {
    method: 'GET',
    accessToken,
  });
}

export async function updateRecyclerProfile(
  accessToken: string,
  payload: UpdateRecyclerProfilePayload,
): Promise<{ partner: RecyclerPartnerProfile }> {
  return apiRequest<{ partner: RecyclerPartnerProfile }>('/recycler/profile', {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function fetchRecyclerRequests(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    status?: RequestStatus;
    collectionMode?: CollectionMode;
    search?: string;
  } = {},
): Promise<PaginatedRecyclerRequestsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.collectionMode) qs.set('collectionMode', params.collectionMode);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const query = qs.toString();
  return apiRequest<PaginatedRecyclerRequestsResponse>(
    `/recycler/requests${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      accessToken,
    },
  );
}

export async function fetchRecyclerRequestById(
  accessToken: string,
  id: string,
): Promise<{ request: RecyclerDisposalRequest }> {
  return apiRequest<{ request: RecyclerDisposalRequest }>(
    `/recycler/requests/${encodeURIComponent(id)}`,
    {
      method: 'GET',
      accessToken,
    },
  );
}

export async function updateRecyclerRequestStatus(
  accessToken: string,
  id: string,
  payload: UpdateRecyclerStatusPayload,
): Promise<{
  request: RecyclerDisposalRequest;
  statusHistory: StatusHistoryEntry[];
  disposalRecord: DisposalRecordDto | null;
}> {
  return apiRequest<{
    request: RecyclerDisposalRequest;
    statusHistory: StatusHistoryEntry[];
    disposalRecord: DisposalRecordDto | null;
  }>(`/recycler/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function updateRecyclerDisposalRecord(
  accessToken: string,
  id: string,
  payload: UpdateDisposalRecordPayload,
): Promise<{
  request: RecyclerDisposalRequest;
  disposalRecord: DisposalRecordDto | null;
}> {
  return apiRequest<{
    request: RecyclerDisposalRequest;
    disposalRecord: DisposalRecordDto | null;
  }>(`/recycler/requests/${encodeURIComponent(id)}/disposal-record`, {
    method: 'PATCH',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function scheduleRecyclerPickup(
  accessToken: string,
  id: string,
  payload: SchedulePickupPayload,
): Promise<{
  schedule: PickupScheduleDto | null;
  request: RecyclerDisposalRequest;
}> {
  return apiRequest<{
    schedule: PickupScheduleDto | null;
    request: RecyclerDisposalRequest;
  }>(`/recycler/requests/${encodeURIComponent(id)}/schedule`, {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function fetchRecyclerSchedules(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    status?: ScheduleStatus;
    from?: string;
    to?: string;
  } = {},
): Promise<PaginatedRecyclerSchedulesResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const query = qs.toString();
  return apiRequest<PaginatedRecyclerSchedulesResponse>(
    `/recycler/schedules${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      accessToken,
    },
  );
}

export async function fetchAdminUsers(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    role?: UserRole;
    isActive?: boolean;
    search?: string;
  } = {},
): Promise<PaginatedAdminUsersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.role) qs.set('role', params.role);
  if (typeof params.isActive === 'boolean') qs.set('isActive', String(params.isActive));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const query = qs.toString();
  return apiRequest<PaginatedAdminUsersResponse>(
    `/admin/users${query ? `?${query}` : ''}`,
    { method: 'GET', accessToken },
  );
}

export async function provisionAdminAccount(
  accessToken: string,
  payload: InviteAdminPayload,
): Promise<ProvisionAdminResponse> {
  return apiRequest<ProvisionAdminResponse>('/admin/admins', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function resendAdminInvite(
  accessToken: string,
  userId: string,
): Promise<ResendInviteResponse> {
  return apiRequest<ResendInviteResponse>(
    `/admin/users/${encodeURIComponent(userId)}/resend-invite`,
    {
      method: 'POST',
      accessToken,
    },
  );
}

export async function updateAdminUserStatus(
  accessToken: string,
  userId: string,
  isActive: boolean,
): Promise<{ user: AdminUserRow }> {
  return apiRequest<{ user: AdminUserRow }>(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify({ isActive }),
    },
  );
}

export async function fetchAdminPartners(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    verificationStatus?: PartnerVerificationStatus;
    isDemo?: boolean;
    search?: string;
  } = {},
): Promise<PaginatedAdminPartnersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
  if (typeof params.isDemo === 'boolean') qs.set('isDemo', String(params.isDemo));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const query = qs.toString();
  return apiRequest<PaginatedAdminPartnersResponse>(
    `/admin/partners${query ? `?${query}` : ''}`,
    { method: 'GET', accessToken },
  );
}

export async function provisionAdminRecycler(
  accessToken: string,
  payload: ProvisionRecyclerPayload,
): Promise<{ partner: AdminPartnerRow }> {
  return apiRequest<{ partner: AdminPartnerRow }>('/admin/recyclers', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function verifyAdminPartner(
  accessToken: string,
  partnerId: string,
  payload: VerifyPartnerPayload,
): Promise<{ partner: AdminPartnerRow }> {
  return apiRequest<{ partner: AdminPartnerRow }>(
    `/admin/partners/${encodeURIComponent(partnerId)}/verify`,
    {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchAdminCategories(
  accessToken: string,
  params: { search?: string; isActive?: boolean } = {},
): Promise<{ categories: AdminCategoryRow[] }> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (typeof params.isActive === 'boolean') qs.set('isActive', String(params.isActive));
  const query = qs.toString();
  return apiRequest<{ categories: AdminCategoryRow[] }>(
    `/admin/categories${query ? `?${query}` : ''}`,
    { method: 'GET', accessToken },
  );
}

export async function createAdminCategory(
  accessToken: string,
  payload: CreateAdminCategoryPayload,
): Promise<{ category: AdminCategoryRow }> {
  return apiRequest<{ category: AdminCategoryRow }>('/admin/categories', {
    method: 'POST',
    accessToken,
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCategory(
  accessToken: string,
  categoryId: string,
  payload: UpdateAdminCategoryPayload,
): Promise<{ category: AdminCategoryRow }> {
  return apiRequest<{ category: AdminCategoryRow }>(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchAdminRequests(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    status?: RequestStatus;
    partnerId?: string;
    categoryId?: string;
    collectionMode?: CollectionMode;
    from?: string;
    to?: string;
    search?: string;
  } = {},
): Promise<PaginatedAdminRequestsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.partnerId) qs.set('partnerId', params.partnerId);
  if (params.categoryId) qs.set('categoryId', params.categoryId);
  if (params.collectionMode) qs.set('collectionMode', params.collectionMode);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  const query = qs.toString();
  return apiRequest<PaginatedAdminRequestsResponse>(
    `/admin/requests${query ? `?${query}` : ''}`,
    { method: 'GET', accessToken },
  );
}

export async function fetchAdminDisposalRecords(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    outcomeStatus?: DisposalOutcome;
    partnerId?: string;
    isVerifiedData?: boolean;
    from?: string;
    to?: string;
  } = {},
): Promise<PaginatedAdminDisposalRecordsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.outcomeStatus) qs.set('outcomeStatus', params.outcomeStatus);
  if (params.partnerId) qs.set('partnerId', params.partnerId);
  if (typeof params.isVerifiedData === 'boolean') {
    qs.set('isVerifiedData', String(params.isVerifiedData));
  }
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  const query = qs.toString();
  return apiRequest<PaginatedAdminDisposalRecordsResponse>(
    `/admin/disposal-records${query ? `?${query}` : ''}`,
    { method: 'GET', accessToken },
  );
}

export async function fetchAdminAnalytics(
  accessToken: string,
): Promise<AdminAnalyticsResponse> {
  return apiRequest<AdminAnalyticsResponse>('/admin/analytics', {
    method: 'GET',
    accessToken,
  });
}

export async function fetchAdminSystemStatus(
  accessToken: string,
): Promise<AdminSystemStatusResponse> {
  return apiRequest<AdminSystemStatusResponse>('/admin/system-status', {
    method: 'GET',
    accessToken,
  });
}
