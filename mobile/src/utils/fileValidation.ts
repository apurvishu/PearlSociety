export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB (matches FileSniffer.MAX_PROOF_BYTES)
export const MAX_STATEMENT_BYTES = 10 * 1024 * 1024; // 10 MB (matches FileSniffer.MAX_STATEMENT_BYTES)

export const ALLOWED_PROOF_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

export const ALLOWED_STATEMENT_EXTENSIONS = [
  'csv',
  'xlsx',
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'webp',
] as const;

export const ALLOWED_STATEMENT_MIME_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export interface LocalFileCandidate {
  uri: string;
  name?: string | null;
  mimeType?: string | null;
  size?: number | null;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedName: string;
  resolvedMimeType: string;
}

export function sanitizeUploadFilename(name?: string | null, fallback = 'upload.bin'): string {
  const raw = (name || fallback).trim();
  const base = raw.split(/[/\\]/).pop() || fallback;
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"|?*]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.slice(0, 180) || fallback;
}

export function inferMimeFromFilename(name: string): string | null {
  const ext = name.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'pdf':
      return 'application/pdf';
    case 'csv':
      return 'text/csv';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    default:
      return null;
  }
}

export function validateProofFile(file: LocalFileCandidate): FileValidationResult {
  const sanitizedName = sanitizeUploadFilename(file.name, 'payment-proof');
  const rawMime = (file.mimeType || inferMimeFromFilename(sanitizedName) || '').toLowerCase();
  const resolvedMimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

  if (!ALLOWED_PROOF_MIME_TYPES.includes(resolvedMimeType as (typeof ALLOWED_PROOF_MIME_TYPES)[number])) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType: resolvedMimeType || 'application/octet-stream',
      error: `Unsupported proof format (${resolvedMimeType || 'unknown'}). Allowed: PNG, JPEG, WEBP, PDF.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType,
      error: 'Selected file is empty.',
    };
  }

  if (typeof file.size === 'number' && file.size > MAX_PROOF_BYTES) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType,
      error: `File size ${(file.size / 1024 / 1024).toFixed(2)} MB exceeds the 5 MB limit.`,
    };
  }

  return { valid: true, sanitizedName, resolvedMimeType };
}

export function validateBankStatementFile(file: LocalFileCandidate): FileValidationResult {
  const sanitizedName = sanitizeUploadFilename(file.name, 'statement');
  const ext = sanitizedName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'xls') {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType: 'application/vnd.ms-excel',
      error: 'Legacy binary .xls files are not supported. Export as .xlsx, .csv, or .pdf.',
    };
  }

  const rawMime = (file.mimeType || inferMimeFromFilename(sanitizedName) || '').toLowerCase();
  const resolvedMimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

  const extAllowed = ALLOWED_STATEMENT_EXTENSIONS.includes(
    ext as (typeof ALLOWED_STATEMENT_EXTENSIONS)[number]
  );
  const mimeAllowed = ALLOWED_STATEMENT_MIME_TYPES.includes(
    resolvedMimeType as (typeof ALLOWED_STATEMENT_MIME_TYPES)[number]
  );

  if (!extAllowed && !mimeAllowed) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType: resolvedMimeType || 'application/octet-stream',
      error: 'Unsupported statement format. Allowed: CSV, XLSX, PDF, PNG, JPEG, WEBP.',
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType: resolvedMimeType || 'application/octet-stream',
      error: 'Bank statement file is empty.',
    };
  }

  if (typeof file.size === 'number' && file.size > MAX_STATEMENT_BYTES) {
    return {
      valid: false,
      sanitizedName,
      resolvedMimeType: resolvedMimeType || 'application/octet-stream',
      error: `File size ${(file.size / 1024 / 1024).toFixed(2)} MB exceeds the 10 MB limit.`,
    };
  }

  return {
    valid: true,
    sanitizedName,
    resolvedMimeType: resolvedMimeType || inferMimeFromFilename(sanitizedName) || 'application/octet-stream',
  };
}
