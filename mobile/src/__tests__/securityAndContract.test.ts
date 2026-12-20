import { ApiError, setAccessToken } from '../api/client';
import {
  approveSubmission,
  fetchResidentSocietyLedger,
  listPublicSocieties,
  rejectSubmission,
} from '../api/endpoints';

function mockResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({}),
    json: async () => body,
  } as unknown as Response;
}

describe('API Contract, Error Resilience & Security Encoding', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    setAccessToken('test-jwt');
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('URL-encodes search query containing SQL metacharacters cleanly', async () => {
    const fetchMock = jest.fn().mockResolvedValue(mockResponse(200, { success: true, data: [] }));
    global.fetch = fetchMock;

    await listPublicSocieties("Pearl'; DROP TABLE societies;--");
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain('/public/societies?query=');
    expect(calledUrl).not.toContain('DROP TABLE');
    expect(calledUrl).toContain('DROP%20TABLE');
  });

  it('surfaces 403 FORBIDDEN, 409 CONFLICT, 429 RATE_LIMITED, and 500 cleanly without losing error codes', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(403, {
          success: false,
          error: { code: 'SOCIETY_LEDGER_DISABLED', message: 'Ledger view disabled' },
        })
      )
      .mockResolvedValueOnce(
        mockResponse(409, {
          success: false,
          error: { code: 'BANK_TX_CONSUMED', message: 'Already consumed by another approval' },
        })
      )
      .mockResolvedValueOnce(
        mockResponse(429, {
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many requests' },
        })
      )
      .mockResolvedValueOnce(
        mockResponse(500, {
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error' },
        })
      );

    await expect(fetchResidentSocietyLedger(1)).rejects.toMatchObject({
      status: 403,
      code: 'SOCIETY_LEDGER_DISABLED',
    });

    await expect(
      approveSubmission(1, 55, { bank_transaction_id: 99 })
    ).rejects.toMatchObject({
      status: 409,
      code: 'BANK_TX_CONSUMED',
    });

    await expect(rejectSubmission(1, 55, 'Invalid UTR')).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
    });

    await expect(rejectSubmission(1, 55, 'Invalid UTR')).rejects.toBeInstanceOf(ApiError);
  });

  it('maps network timeout / abort errors safely without exposing sensitive info', async () => {
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn().mockRejectedValueOnce(abortErr);

    await expect(listPublicSocieties()).rejects.toMatchObject({
      status: 0,
      code: 'TIMEOUT',
    });
  });
});
