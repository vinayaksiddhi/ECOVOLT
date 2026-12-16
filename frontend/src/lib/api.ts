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

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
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
