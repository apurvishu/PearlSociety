import { resolveAppConfig } from '../config/env';
import {
  MAX_PROOF_BYTES,
  MAX_STATEMENT_BYTES,
  sanitizeUploadFilename,
  validateBankStatementFile,
  validateProofFile,
} from '../utils/fileValidation';
import { formatInrAmount, formatOptionalText, normalizeUtr } from '../utils/format';
import { redactString, redactValue } from '../utils/logger';

describe('Environment & Security Policy', () => {
  it('enforces HTTPS in staging and production', () => {
    expect(() =>
      resolveAppConfig({
        EXPO_PUBLIC_APP_ENV: 'production',
        EXPO_PUBLIC_API_URL: 'http://api.pearlsociety.in/api/v1',
      })
    ).toThrow(/Security policy violation/);

    expect(() =>
      resolveAppConfig({
        EXPO_PUBLIC_APP_ENV: 'staging',
        EXPO_PUBLIC_API_URL: 'http://staging.pearlsociety.in/api/v1',
      })
    ).toThrow(/Security policy violation/);

    const prod = resolveAppConfig({
      EXPO_PUBLIC_APP_ENV: 'production',
      EXPO_PUBLIC_API_URL: 'https://api.pearlsociety.in/api/v1/',
    });
    expect(prod.apiBaseUrl).toBe('https://api.pearlsociety.in/api/v1');
    expect(prod.isProduction).toBe(true);
    expect(prod.allowsInsecureHttp).toBe(false);
  });

  it('defaults to local staging-safe emulator host and blocks external cleartext HTTP', () => {
    const local = resolveAppConfig({});
    expect(local.env).toBe('local');
    expect(local.apiBaseUrl).toBe('http://10.0.2.2:8080/api/v1');
    expect(local.allowsInsecureHttp).toBe(true);

    expect(() =>
      resolveAppConfig({
        EXPO_PUBLIC_APP_ENV: 'local',
        EXPO_PUBLIC_API_URL: 'http://remote.example.com/api/v1',
      })
    ).toThrow(/Security policy violation/);
  });
});

describe('Log Redaction', () => {
  it('redacts Bearer tokens, ps_refresh cookies, passwords, OTPs, and emails', () => {
    expect(redactString('Authorization: Bearer eyJhbGciOi.abc.123')).toBe(
      'Authorization: Bearer [REDACTED]'
    );
    expect(redactString('Cookie: ps_refresh=abc-123.secret')).toBe('Cookie: ps_refresh=[REDACTED]');

    const sanitized = redactValue({
      access_token: 'jwt-secret',
      password: 'MyPassword123!',
      otp: '482917',
      email: 'resident@example.com',
      submissionId: 42,
    }) as Record<string, unknown>;

    expect(sanitized.access_token).toBe('[REDACTED]');
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.otp).toBe('[REDACTED]');
    expect(sanitized.email).toBe('[REDACTED]');
    expect(sanitized.submissionId).toBe(42);
  });
});

describe('File Validation & Path Sanitization', () => {
  it('strips path traversal and control characters from filenames', () => {
    expect(sanitizeUploadFilename('../../etc/passwd\x00.pdf')).toBe('passwd_.pdf');
    expect(sanitizeUploadFilename('C:\\Users\\test\\..\\receipt.png')).toBe('receipt.png');
  });

  it('validates proof MIME types and 5 MB limit', () => {
    expect(
      validateProofFile({
        uri: 'file:///tmp/proof.png',
        name: 'proof.png',
        mimeType: 'image/png',
        size: 1024,
      }).valid
    ).toBe(true);

    expect(
      validateProofFile({
        uri: 'file:///tmp/proof.exe',
        name: 'proof.exe',
        mimeType: 'application/x-msdownload',
        size: 1024,
      }).valid
    ).toBe(false);

    expect(
      validateProofFile({
        uri: 'file:///tmp/empty.jpg',
        name: 'empty.jpg',
        mimeType: 'image/jpeg',
        size: 0,
      }).valid
    ).toBe(false);

    expect(
      validateProofFile({
        uri: 'file:///tmp/big.pdf',
        name: 'big.pdf',
        mimeType: 'application/pdf',
        size: MAX_PROOF_BYTES + 1,
      }).valid
    ).toBe(false);
  });

  it('validates bank statement formats, rejects legacy .xls, and enforces 10 MB limit', () => {
    expect(
      validateBankStatementFile({
        uri: 'file:///tmp/stmt.csv',
        name: 'stmt.csv',
        mimeType: 'text/csv',
        size: 2048,
      }).valid
    ).toBe(true);

    const legacyXls = validateBankStatementFile({
      uri: 'file:///tmp/stmt.xls',
      name: 'stmt.xls',
      mimeType: 'application/vnd.ms-excel',
      size: 2048,
    });
    expect(legacyXls.valid).toBe(false);
    expect(legacyXls.error).toMatch(/Legacy binary \.xls/);

    expect(
      validateBankStatementFile({
        uri: 'file:///tmp/big.pdf',
        name: 'big.pdf',
        mimeType: 'application/pdf',
        size: MAX_STATEMENT_BYTES + 1,
      }).valid
    ).toBe(false);
  });
});

describe('Formatting Helpers', () => {
  it('formats INR amounts, optional values, and normalizes UTRs', () => {
    expect(formatInrAmount(3000)).toBe('₹3,000');
    expect(formatInrAmount(null)).toBe('Not extracted');
    expect(formatOptionalText('  ')).toBe('Not extracted');
    expect(normalizeUtr('txn-1234 5678')).toBe('TXN12345678');
  });
});
