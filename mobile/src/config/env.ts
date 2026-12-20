export type AppEnvironment = 'local' | 'staging' | 'production';

export interface AppConfig {
  env: AppEnvironment;
  apiBaseUrl: string;
  webPortalUrl: string;
  requestTimeoutMs: number;
  isProduction: boolean;
  allowsInsecureHttp: boolean;
}

const DEFAULT_LOCAL_API_URL = 'http://10.0.2.2:8080/api/v1';
const DEFAULT_WEB_PORTAL_URL = 'https://pearlsociety.pages.dev';

function normalizeEnv(raw?: string): AppEnvironment {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'production' || val === 'prod') return 'production';
  if (val === 'staging' || val === 'stage') return 'staging';
  return 'local';
}

function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

// Direct property access is required so babel-preset-expo inlines EXPO_PUBLIC_* at bundle time.
const BUNDLED_ENV: Record<string, string | undefined> = {
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_WEB_PORTAL_URL: process.env.EXPO_PUBLIC_WEB_PORTAL_URL,
};

export function resolveAppConfig(
  rawEnv: Record<string, string | undefined> = BUNDLED_ENV
): AppConfig {
  const env = normalizeEnv(rawEnv.EXPO_PUBLIC_APP_ENV);
  const rawApiUrl = rawEnv.EXPO_PUBLIC_API_URL?.trim();

  // Staging-first / local-first safety: never silently fall back to production for local/dev builds.
  const apiBaseUrl = normalizeUrl(rawApiUrl || DEFAULT_LOCAL_API_URL);
  const webPortalUrl = normalizeUrl(rawEnv.EXPO_PUBLIC_WEB_PORTAL_URL || DEFAULT_WEB_PORTAL_URL);

  const isHttps = apiBaseUrl.startsWith('https://');
  const isLocalHttp =
    apiBaseUrl.startsWith('http://10.0.2.2') ||
    apiBaseUrl.startsWith('http://localhost') ||
    apiBaseUrl.startsWith('http://127.0.0.1');

  if ((env === 'production' || env === 'staging') && !isHttps) {
    throw new Error(
      `Security policy violation: ${env} environment requires an HTTPS API URL (received "${apiBaseUrl}").`
    );
  }

  if (env === 'local' && !isHttps && !isLocalHttp) {
    throw new Error(
      `Security policy violation: cleartext HTTP is permitted only for local emulator/loopback hosts (received "${apiBaseUrl}").`
    );
  }

  return {
    env,
    apiBaseUrl,
    webPortalUrl,
    requestTimeoutMs: 60000,
    isProduction: env === 'production',
    allowsInsecureHttp: env === 'local' && isLocalHttp,
  };
}

export const APP_CONFIG: AppConfig = resolveAppConfig();
