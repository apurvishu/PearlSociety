import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import { APP_CONFIG } from '../config/env';
import { logger } from '../utils/logger';
import { clearAllSessionSecrets, loadRefreshCookie, saveRefreshCookie } from '../auth/secureStorage';
import { extractRefreshCookieFromHeaders } from './cookies';
import { ApiEnvelope } from './types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(status: number, code: string, message: string, details?: unknown, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onSessionExpiredHandler: ((reason?: string) => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setOnSessionExpired(handler: ((reason?: string) => void) | null) {
  onSessionExpiredHandler = handler;
}

export function generateRequestId(): string {
  try {
    return Crypto.randomUUID();
  } catch {
    return `ps-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function generateIdempotencyKey(prefix = 'mob'): string {
  return `${prefix}-${generateRequestId()}`.slice(0, 100);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = APP_CONFIG.requestTimeoutMs
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      credentials: 'omit',
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(0, 'TIMEOUT', 'Request timed out. Check your network and try again.');
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to connect to the server. Verify your internet connection and API host.'
    );
  } finally {
    clearTimeout(timer);
  }
}

async function syncRefreshCookieFromResponse(res: Response): Promise<void> {
  const parsed = extractRefreshCookieFromHeaders(res.headers);
  if (!parsed.found) return;
  if (parsed.cleared) {
    await saveRefreshCookie(null);
  } else if (parsed.value) {
    await saveRefreshCookie(parsed.value);
  }
}

/**
 * Single-flight refresh using ps_refresh stored in Android Keystore-backed SecureStore.
 * Uses credentials: 'omit' + explicit Cookie header so OkHttp never falls back to WebView CookieManager.
 */
export async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const storedRefresh = await loadRefreshCookie();
      if (!storedRefresh) {
        inMemoryAccessToken = null;
        return null;
      }

      const res = await fetchWithTimeout(`${APP_CONFIG.apiBaseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          'X-Request-Id': generateRequestId(),
          Cookie: `ps_refresh=${storedRefresh}`,
        },
      });

      await syncRefreshCookieFromResponse(res);

      if (!res.ok) {
        inMemoryAccessToken = null;
        if (res.status === 401 || res.status === 403) {
          await clearAllSessionSecrets();
        }
        return null;
      }

      const json = (await res.json()) as ApiEnvelope<{ access_token: string }>;
      if (json.success && json.data?.access_token) {
        inMemoryAccessToken = json.data.access_token;
        return inMemoryAccessToken;
      }

      inMemoryAccessToken = null;
      return null;
    } catch (err) {
      logger.warn('Refresh request failed', {
        code: err instanceof ApiError ? err.code : 'UNKNOWN',
      });
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface ApiRequestOptions {
  auth?: boolean;
  retryOn401?: boolean;
  captureRefreshCookie?: boolean;
  timeoutMs?: number;
  extraHeaders?: Record<string, string>;
}

export async function apiRequest<T>(
  path: string,
  options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {},
  config: ApiRequestOptions = {}
): Promise<T> {
  const {
    auth = true,
    retryOn401 = true,
    captureRefreshCookie = false,
    timeoutMs = APP_CONFIG.requestTimeoutMs,
  } = config;

  const requestId = generateRequestId();
  const headers: Record<string, string> = {
    'X-Request-Id': requestId,
    ...(options.headers || {}),
  };

  if (auth && inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetchWithTimeout(
    `${APP_CONFIG.apiBaseUrl}${path}`,
    {
      ...options,
      headers,
    },
    timeoutMs
  );

  if (captureRefreshCookie) {
    await syncRefreshCookieFromResponse(res);
  }

  if (res.status === 401 && auth && retryOn401) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      return apiRequest<T>(path, options, {
        ...config,
        retryOn401: false,
      });
    }
    inMemoryAccessToken = null;
    await clearAllSessionSecrets();
    onSessionExpiredHandler?.('Your session expired or was revoked. Please sign in again.');
    throw new ApiError(401, 'SESSION_EXPIRED', 'Your session expired. Please sign in again.', undefined, requestId);
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiError(res.status, 'INVALID_RESPONSE', `Server returned HTTP ${res.status}`, undefined, requestId);
  }

  if (!res.ok || !json?.success) {
    throw new ApiError(
      res.status,
      json?.error?.code || 'REQUEST_FAILED',
      json?.error?.message || `Request failed with HTTP ${res.status}`,
      json?.error?.details,
      json?.meta?.requestId || requestId
    );
  }

  return json.data as T;
}

export async function logoutSession(): Promise<void> {
  const storedRefresh = await loadRefreshCookie();
  try {
    if (storedRefresh) {
      await fetchWithTimeout(`${APP_CONFIG.apiBaseUrl}/auth/logout`, {
        method: 'POST',
        headers: {
          'X-Request-Id': generateRequestId(),
          Cookie: `ps_refresh=${storedRefresh}`,
        },
      }).catch(() => {});
    }
  } finally {
    inMemoryAccessToken = null;
    await clearAllSessionSecrets();
  }
}

export interface DownloadedProof {
  localUri: string;
  mimeType: string;
  cleanup: () => Promise<void>;
}

/**
 * Downloads private payment proof bytes through the authorized backend proxy into
 * the app's private cache directory (never public storage), handling 401 token refresh.
 */
export async function downloadPrivateProof(
  societyId: number,
  submissionId: number
): Promise<DownloadedProof> {
  const url = `${APP_CONFIG.apiBaseUrl}/societies/${societyId}/payments/submissions/${submissionId}/proof`;
  const attempt = async (token: string | null) => {
    const headers: Record<string, string> = {
      'X-Request-Id': generateRequestId(),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetchWithTimeout(url, { method: 'GET', headers }, 30000);
  };

  let res = await attempt(inMemoryAccessToken);
  if (res.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      res = await attempt(refreshed);
    } else {
      inMemoryAccessToken = null;
      await clearAllSessionSecrets();
      onSessionExpiredHandler?.('Your session expired. Please sign in again.');
      throw new ApiError(401, 'SESSION_EXPIRED', 'Session expired while loading proof');
    }
  }

  if (!res.ok) {
    throw new ApiError(res.status, 'PROOF_FETCH_FAILED', `Could not load payment proof (HTTP ${res.status})`);
  }

  const mimeType = (res.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
      ? 'webp'
      : 'jpg';

  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const file = new FileSystem.File(
    FileSystem.Paths.cache,
    `ps-proof-${societyId}-${submissionId}-${Date.now()}.${ext}`
  );
  file.create({ overwrite: true });
  await file.write(bytes);

  return {
    localUri: file.uri,
    mimeType,
    cleanup: async () => {
      try {
        if (file.exists) file.delete();
      } catch {
        // Ignore cleanup failure
      }
    },
  };
}
