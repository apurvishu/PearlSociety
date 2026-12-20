const SENSITIVE_KEY_PATTERN =
  /(token|cookie|password|secret|otp|authorization|ps_refresh|email|phone)/i;

const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._-]+/gi;
const COOKIE_PATTERN = /ps_refresh=[^;\s]+/gi;

export function redactString(input: string): string {
  return input
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(COOKIE_PATTERN, 'ps_refresh=[REDACTED]');
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = redactValue(val, depth + 1);
    }
  }
  return out;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    if (!__DEV__) return;
    console.info(`[PearlSociety] ${redactString(message)}`, meta ? redactValue(meta) : '');
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (!__DEV__) return;
    console.warn(`[PearlSociety] ${redactString(message)}`, meta ? redactValue(meta) : '');
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(`[PearlSociety] ${redactString(message)}`, meta ? redactValue(meta) : '');
  },
};
