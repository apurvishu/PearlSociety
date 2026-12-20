const REFRESH_COOKIE_NAME = 'ps_refresh';
const REFRESH_TOKEN_SHAPE = /^[0-9a-fA-F-]{36}\.[A-Za-z0-9_-]{32,}$/;

/**
 * Extracts `ps_refresh=<sessionId>.<secret>` from an HTTP Set-Cookie header string.
 * Returns null when the cookie is absent or cleared (Max-Age=0 / empty value).
 */
export function extractRefreshCookieFromHeaders(headers: Headers): {
  found: boolean;
  value: string | null;
  cleared: boolean;
} {
  const rawSetCookie = headers.get('set-cookie');
  if (!rawSetCookie) {
    return { found: false, value: null, cleared: false };
  }

  // Spring Boot returns a single ps_refresh Set-Cookie header; handle comma-joined headers defensively.
  const regex = new RegExp(`(?:^|,\\s*|;\\s*)${REFRESH_COOKIE_NAME}=([^;\\s,]*)(?:;([^,]*))?`, 'i');
  const match = rawSetCookie.match(regex);
  if (!match) {
    return { found: false, value: null, cleared: false };
  }

  const rawValue = (match[1] || '').trim();
  const attrs = (match[2] || '').toLowerCase();
  const isCleared = !rawValue || attrs.includes('max-age=0');

  if (isCleared) {
    return { found: true, value: null, cleared: true };
  }

  if (!REFRESH_TOKEN_SHAPE.test(rawValue)) {
    return { found: true, value: null, cleared: false };
  }

  return { found: true, value: rawValue, cleared: false };
}

export function isValidRefreshTokenFormat(value: string | null | undefined): boolean {
  return Boolean(value && REFRESH_TOKEN_SHAPE.test(value.trim()));
}
