import * as SecureStore from 'expo-secure-store';
import { extractRefreshCookieFromHeaders } from '../api/cookies';
import {
  ApiError,
  apiRequest,
  getAccessToken,
  setAccessToken,
  setOnSessionExpired,
  tryRefreshAccessToken,
} from '../api/client';
import { logout, residentLogin, uploadPaymentProof } from '../api/endpoints';

const VALID_COOKIE_1 = '11111111-2222-4333-8444-555555555555.abcdefghijklmnopqrstuvwxyz123456';
const VALID_COOKIE_2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.zyxwvutsrqponmlkjihgfedcba654321';

function mockResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  const h = new Headers(headers);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: h,
    json: async () => body,
  } as unknown as Response;
}

describe('Refresh Cookie Parsing', () => {
  it('extracts valid ps_refresh cookie and ignores cleared cookies', () => {
    const validHeaders = new Headers({
      'set-cookie': `ps_refresh=${VALID_COOKIE_1}; Path=/api/v1/auth; Max-Age=604800; HttpOnly; SameSite=Lax`,
    });
    expect(extractRefreshCookieFromHeaders(validHeaders)).toEqual({
      found: true,
      value: VALID_COOKIE_1,
      cleared: false,
    });

    const clearedHeaders = new Headers({
      'set-cookie': 'ps_refresh=; Path=/api/v1/auth; Max-Age=0; HttpOnly',
    });
    expect(extractRefreshCookieFromHeaders(clearedHeaders)).toEqual({
      found: true,
      value: null,
      cleared: true,
    });
  });
});

describe('API Client Auth, Refresh Mutex & Idempotent Upload', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    setAccessToken(null);
    setOnSessionExpired(null);
    (SecureStore as unknown as { __resetMockStore: () => void }).__resetMockStore();
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('captures ps_refresh into SecureStore on login with credentials: omit and rotates cleanly', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(
          200,
          {
            success: true,
            data: {
              access_token: 'access-1',
              token_type: 'Bearer',
              expires_in: 900,
              user: { id: 7, email: 'r@example.com', full_name: 'R', email_verified: true, memberships: [] },
            },
          },
          { 'set-cookie': `ps_refresh=${VALID_COOKIE_1}; Path=/api/v1/auth; HttpOnly` }
        )
      )
      .mockResolvedValueOnce(
        mockResponse(
          200,
          { success: true, data: { access_token: 'access-2', token_type: 'Bearer', expires_in: 900 } },
          { 'set-cookie': `ps_refresh=${VALID_COOKIE_2}; Path=/api/v1/auth; HttpOnly` }
        )
      )
      .mockResolvedValueOnce(mockResponse(200, { success: true, data: { message: 'Signed out' } }));

    global.fetch = fetchMock;

    await residentLogin({ email: 'r@example.com', password: 'password123' });
    expect(getAccessToken()).toBe('access-1');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
    expect(await SecureStore.getItemAsync('pearl_society_refresh_cookie')).toBe(VALID_COOKIE_1);

    const refreshed = await tryRefreshAccessToken();
    expect(refreshed).toBe('access-2');
    expect(fetchMock.mock.calls[1][1].headers.Cookie).toBe(`ps_refresh=${VALID_COOKIE_1}`);
    expect(await SecureStore.getItemAsync('pearl_society_refresh_cookie')).toBe(VALID_COOKIE_2);

    await logout();
    expect(getAccessToken()).toBeNull();
    expect(fetchMock.mock.calls[2][1].headers.Cookie).toBe(`ps_refresh=${VALID_COOKIE_2}`);
    expect(await SecureStore.getItemAsync('pearl_society_refresh_cookie')).toBeNull();
  });

  it('deduplicates concurrent 401 refreshes into a single /auth/refresh call', async () => {
    await SecureStore.setItemAsync('pearl_society_refresh_cookie', VALID_COOKIE_1);
    setAccessToken('expired-token');

    let refreshCount = 0;
    global.fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        refreshCount += 1;
        return mockResponse(
          200,
          { success: true, data: { access_token: 'fresh-token' } },
          { 'set-cookie': `ps_refresh=${VALID_COOKIE_2}; Path=/api/v1/auth; HttpOnly` }
        );
      }
      if (getAccessToken() === 'expired-token') {
        return mockResponse(401, { success: false, error: { code: 'UNAUTHENTICATED', message: 'Expired' } });
      }
      return mockResponse(200, { success: true, data: { ok: true } });
    }) as unknown as typeof fetch;

    const [a, b] = await Promise.all([
      apiRequest<{ ok: boolean }>('/users/me'),
      apiRequest<{ ok: boolean }>('/notifications'),
    ]);

    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(refreshCount).toBe(1);
  });

  it('clears session and invokes onSessionExpired when refresh fails', async () => {
    await SecureStore.setItemAsync('pearl_society_refresh_cookie', VALID_COOKIE_1);
    setAccessToken('expired-token');
    const expiredSpy = jest.fn();
    setOnSessionExpired(expiredSpy);

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(401, { success: false, error: { code: 'UNAUTHENTICATED', message: 'Expired' } })
      )
      .mockResolvedValueOnce(
        mockResponse(401, { success: false, error: { code: 'INVALID_SESSION', message: 'Revoked' } })
      );

    await expect(apiRequest('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(expiredSpy).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    expect(await SecureStore.getItemAsync('pearl_society_refresh_cookie')).toBeNull();
  });

  it('preserves X-Idempotency-Key across upload retries', async () => {
    setAccessToken('valid-token');
    const fetchMock = jest.fn().mockResolvedValue(
      mockResponse(201, {
        success: true,
        data: { submission_id: 99, flat_id: 4, status: 'pending_review' },
      })
    );
    global.fetch = fetchMock;

    const res = await uploadPaymentProof(
      1,
      { uri: 'file:///tmp/p.png', name: 'p.png', type: 'image/png' },
      { flatId: 4, hintText: 'Nov', idempotencyKey: 'fixed-idem-key-123' }
    );

    expect(res.submission_id).toBe(99);
    expect(fetchMock.mock.calls[0][1].headers['X-Idempotency-Key']).toBe('fixed-idem-key-123');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
  });
});
