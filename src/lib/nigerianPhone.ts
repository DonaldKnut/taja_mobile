/**
 * Nigerian mobile normalization (parity with web `normalizeNigerianPhone`).
 * Accepts 080…, 234…, +234… and returns E.164-style +234… when valid.
 */
export function normalizeNigerianPhone(input: string): string {
  const raw = input.trim().replace(/\s+/g, '');
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234')) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    digits = `234${digits.slice(1)}`;
    return `+${digits}`;
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return `+234${digits}`;
  }
  return raw.startsWith('+') ? raw : `+${digits}`;
}

/** True if value looks like a valid Nigerian mobile after normalization. */
export function isValidNigerianPhone(input: string): boolean {
  const n = normalizeNigerianPhone(input);
  return /^\+234[789]\d{9}$/.test(n);
}

/** 10 digits after country code (7/8/9 + 9 more), for UI where +234 is fixed. */
export function isValidNationalMobileDigits(digits: string): boolean {
  const d = digits.replace(/\D/g, '');
  return /^[789]\d{9}$/.test(d);
}

/** Build E.164 from national digits only (user types 810…, not 234). */
export function nationalDigitsToE164(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 10);
  return `+234${d}`;
}

/**
 * Prefill the national segment from stored phone (+234…, 080…, etc.).
 */
export function nationalDigitsFromStoredPhone(stored: string): string {
  const t = stored.trim();
  if (!t) return '';
  const n = normalizeNigerianPhone(t);
  if (/^\+234[789]\d{9}$/.test(n)) {
    return n.slice(4);
  }
  const d = t.replace(/\D/g, '');
  if (d.startsWith('234') && d.length >= 13) {
    return d.slice(3, 13);
  }
  if (/^[789]\d{0,9}$/.test(d) && d.length <= 10) {
    return d;
  }
  if (d.startsWith('0') && d.length >= 11) {
    return d.slice(1, 11);
  }
  return d.slice(0, 10);
}
