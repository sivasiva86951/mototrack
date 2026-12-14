export interface RegistrationValidationResult {
  valid: boolean;
  formatted: string;
  normalized: string;
  seriesType: 'standard' | 'bh' | 'special' | 'invalid';
  error?: string;
}

const INDIAN_STATE_UT_CODES = new Set([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN', 'GA', 'GJ',
  'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LA', 'LD', 'MH', 'ML', 'MN', 'MP',
  'MZ', 'NL', 'OD', 'OR', 'PB', 'PY', 'RJ', 'SK', 'TN', 'TR', 'TS', 'UK',
  'UA', 'UP', 'WB',
]);

export function sanitizeRegistrationRaw(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Formats an Indian vehicle registration number with clean spacing while typing or pasting.
 * Examples:
 *  - tn31dx4152 -> TN 31 DX 4152
 *  - ka03ab1234 -> KA 03 AB 1234
 *  - dl8cab1234 -> DL 8C AB 1234
 *  - bh12ab1234 -> BH 12 AB 1234
 *  - 22bh1234ab -> 22 BH 1234 AB
 */
export function formatIndianRegistrationInput(raw: string): string {
  const clean = sanitizeRegistrationRaw(raw);
  if (!clean) return '';

  // Format: 22 BH 1234 AB (official BH series starting with 2 digits + BH)
  if (/^\d{2}BH/.test(clean)) {
    const p1 = clean.slice(0, 2);
    const p2 = clean.slice(2, 4);
    const p3 = clean.slice(4, 8);
    const p4 = clean.slice(8, 10);
    return [p1, p2, p3, p4].filter(Boolean).join(' ');
  }

  // Format: BH 12 AB 1234 (BH prefix)
  if (/^BH\d/.test(clean)) {
    const p1 = clean.slice(0, 2);
    const p2 = clean.slice(2, 4);
    const p3 = clean.slice(4, 6);
    const p4 = clean.slice(6, 11);
    return [p1, p2, p3, p4].filter(Boolean).join(' ');
  }

  // Special Delhi / single-digit RTO with letter (e.g. DL8CAB1234 -> DL 8C AB 1234)
  if (/^[A-Z]{2}\d[A-Z]{1,3}\d{1,5}$/.test(clean)) {
    const m = clean.match(/^([A-Z]{2})(\d[A-Z])([A-Z]{0,2})(\d{1,5})$/);
    if (m) {
      return [m[1], m[2], m[3], m[4]].filter(Boolean).join(' ');
    }
  }

  // Standard Indian RTO format: SS NN [L..LLL] NNNN[N]
  const stdMatch = clean.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,5})$/);
  if (stdMatch) {
    return [stdMatch[1], stdMatch[2], stdMatch[3], stdMatch[4]].filter(Boolean).join(' ');
  }

  // Partial typing progressive spacing
  if (clean.length <= 2) return clean;
  if (clean.length <= 4) return `${clean.slice(0, 2)} ${clean.slice(2)}`;
  const partialMatch = clean.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{0,5})$/);
  if (partialMatch) {
    return [partialMatch[1], partialMatch[2], partialMatch[3], partialMatch[4]]
      .filter(Boolean)
      .join(' ');
  }

  return raw.toUpperCase().replace(/\s+/g, ' ').trim();
}

export function normalizeIndianRegistration(raw: string): string {
  return sanitizeRegistrationRaw(raw);
}

const SPECIAL_SERIES_REGEXES: RegExp[] = [
  /^[A-Z]{2}\d{1,2}(TR|TEMP)[A-Z0-9]{1,6}$/, // Temporary registration
  /^(CD|CC|UN|AF)\d{2,6}[A-Z]{0,2}$/, // Diplomatic / Defense / Special
  /^[A-Z]{2}\d{2}VA\d{4}$/, // Vintage series
];

export function validateIndianRegistration(
  raw: string,
  options: { required?: boolean; existingNormalized?: string[] } = {}
): RegistrationValidationResult {
  const clean = sanitizeRegistrationRaw(raw);

  if (!clean) {
    if (options.required) {
      return {
        valid: false,
        formatted: '',
        normalized: '',
        seriesType: 'invalid',
        error: 'Registration number is required.',
      };
    }
    return { valid: true, formatted: '', normalized: '', seriesType: 'standard' };
  }

  const formatted = formatIndianRegistrationInput(clean);

  // Duplicate check
  if (options.existingNormalized && options.existingNormalized.includes(clean)) {
    return {
      valid: false,
      formatted,
      normalized: clean,
      seriesType: 'invalid',
      error: `Registration ${formatted} is already registered in your garage.`,
    };
  }

  // 1. Official BH Series (22 BH 1234 AB) or BH-prefixed (BH 12 AB 1234)
  if (/^\d{2}BH\d{4}[A-Z]{1,2}$/.test(clean) || /^BH\d{2}[A-Z]{1,2}\d{4,5}$/.test(clean)) {
    return { valid: true, formatted, normalized: clean, seriesType: 'bh' };
  }

  // 2. Special extensible formats
  if (SPECIAL_SERIES_REGEXES.some((rx) => rx.test(clean))) {
    return { valid: true, formatted, normalized: clean, seriesType: 'special' };
  }

  // 3. Standard State/UT RTO formats (including DL 8C AB 1234 and 4-5 digit numbers)
  const stateCode = clean.slice(0, 2);
  const isStandard =
    /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4,5}$/.test(clean) ||
    /^[A-Z]{2}\d[A-Z][A-Z]{1,2}\d{4,5}$/.test(clean);

  if (isStandard) {
    if (!INDIAN_STATE_UT_CODES.has(stateCode)) {
      return {
        valid: false,
        formatted,
        normalized: clean,
        seriesType: 'invalid',
        error: `Unknown Indian state/UT RTO code "${stateCode}". Example: TN 31 DX 4152, KA 03 AB 1234.`,
      };
    }
    return { valid: true, formatted, normalized: clean, seriesType: 'standard' };
  }

  return {
    valid: false,
    formatted,
    normalized: clean,
    seriesType: 'invalid',
    error: 'Enter a valid Indian registration (e.g. TN 31 DX 4152, KA 03 AB 1234, BH 12 AB 1234).',
  };
}
