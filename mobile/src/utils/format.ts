export function parseFiniteAmount(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
      return null;
    }
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export function formatInrAmount(value: unknown, fallback = 'Not extracted'): string {
  const num = parseFiniteAmount(value);
  if (num === null) return fallback;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatOptionalText(value: unknown, fallback = 'Not extracted'): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  const lower = text.toLowerCase();
  if (!text || lower === 'null' || lower === 'undefined' || lower === 'nan') {
    return fallback;
  }
  return text;
}

export function normalizeUtr(value?: string | null): string {
  if (!value) return '';
  return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function formatDisplayDate(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayDateTime(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
