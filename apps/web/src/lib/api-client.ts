import { ApiErrorResponseSchema, type ApiErrorResponse, type ErrorCode } from '@hooklab/shared';
import { webEnv } from '@/config/env';
import { useUiStore } from '@/stores/ui-store';

export class ApiClientError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;
  public readonly timestamp: string;

  constructor(status: number, payload: ApiErrorResponse) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
    this.timestamp = payload.timestamp;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export async function apiClient<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { demoRole } = useUiStore.getState();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${webEnv.NEXT_PUBLIC_API_URL}${normalizedPath}`;

  const headers = new Headers(options.headers);
  headers.set('x-demo-role', demoRole);

  let serializedBody: BodyInit | undefined;
  if (options.body !== undefined) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    serializedBody =
      typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    body: serializedBody,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let json: unknown = null;
  if (text.length > 0) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const parsedError = ApiErrorResponseSchema.safeParse(json);
    if (parsedError.success) {
      throw new ApiClientError(response.status, parsedError.data);
    }
    throw new ApiClientError(response.status, {
      code: 'INTERNAL_ERROR',
      message: response.statusText || 'Request failed',
      timestamp: new Date().toISOString(),
    });
  }

  return json as T;
}
