const GENERIC = "Something went wrong. Please try again.";

/**
 * Pulls a raw message string from common API error body shapes.
 */
function extractRawMessage(data: unknown): string {
  if (data == null) return '';
  if (typeof data === 'string') return data.trim();

  if (typeof data === 'object') {
    const o = data as Record<string, unknown>;

    if (typeof o.message === 'string') return o.message.trim();
    if (typeof o.error === 'string') return o.error.trim();

    if (Array.isArray(o.message)) {
      return o.message.map((m) => (typeof m === 'string' ? m : String(m))).join(' ').trim();
    }

    if (Array.isArray(o.errors)) {
      const parts = o.errors.map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'message' in item) {
          return String((item as { message?: string }).message ?? '');
        }
        return '';
      });
      return parts.filter(Boolean).join(' ').trim();
    }
  }

  return '';
}

/**
 * Maps noisy backend phrases to copy anyone can understand.
 */
function humanize(raw: string, status?: number): string {
  const lower = raw.toLowerCase();

  if (
    status === 401 &&
    (lower.includes('no token') ||
      lower.includes('missing token') ||
      lower.includes('token not'))
  ) {
    return "We couldn't verify your login with the server. Sign out, sign in again, then retry.";
  }

  if (
    lower.includes('illegal argument') ||
    lower.includes('illegal arguments') ||
    lower === 'bad request' ||
    lower.includes('validation failed') ||
    lower.includes('invalid input')
  ) {
    return "Those details don't look quite right. Check your email and password and try again.";
  }

  if (
    lower.includes('invalid credentials') ||
    lower.includes('invalid email or password') ||
    lower.includes('wrong password') ||
    lower.includes('incorrect password')
  ) {
    return "Email or password doesn't match our records.";
  }

  if (lower.includes('user not found') || lower.includes('no account') || lower.includes('account not found')) {
    return "We couldn't find an account with that email.";
  }

  if (lower.includes('email not verified') || lower.includes('verify your email')) {
    return "Please verify your email before signing in.";
  }

  if (lower.includes('too many') || lower.includes('rate limit')) {
    return "Too many sign-in attempts. Wait a moment and try again.";
  }

  /** Email vs phone: backend often says "already exists" for phone; don't blame email. */
  if (
    lower.includes('email is taken') ||
    (lower.includes('duplicate') && lower.includes('email')) ||
    ((lower.includes('already exists') || lower.includes('already registered')) &&
      (lower.includes('email') || lower.includes('e-mail')))
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (
    (lower.includes('already exists') ||
      lower.includes('already registered') ||
      lower.includes('duplicate')) &&
    (lower.includes('phone') || lower.includes('mobile') || lower.includes('telephone'))
  ) {
    return "This phone number is already linked to an account. Try a different number or sign in with that account.";
  }

  if (lower.includes('account') && (lower.includes('disabled') || lower.includes('locked') || lower.includes('suspended'))) {
    return "This account can't sign in right now. Contact support if you need help.";
  }

  // Hide stack traces / ORM noise
  if (
    raw.length > 220 ||
    lower.includes('prisma') ||
    lower.includes('mongoose') ||
    lower.includes('typeerror') ||
    lower.includes('undefined') ||
    lower.includes('econnrefused') ||
    lower.includes('internal server')
  ) {
    if (status === 401) return "Email or password doesn't match our records.";
    if (status === 403) return "You don't have permission to sign in yet.";
    if (status === 404) return "We couldn't find what you asked for.";
    if (status === 429) return "Too many attempts. Please wait and try again.";
    if (status != null && status >= 500) return "Our servers are having trouble. Please try again in a few minutes.";
    return GENERIC;
  }

  return raw;
}

/**
 * Turns axios / network errors into a single friendly sentence for alerts and banners.
 * @param emptyFallback — used when the server returns no parseable message (keeps screen-specific copy).
 */
export function getUserFacingApiMessage(error: unknown, emptyFallback?: string): string {
  if (!error || typeof error !== 'object') return emptyFallback ?? GENERIC;

  const e = error as {
    response?: { data?: unknown; status?: number };
    message?: string;
    code?: string;
  };

  if (e.code === 'ERR_NETWORK' || e.message === 'Network Error') {
    return "Can't reach the server. Check your internet connection and try again.";
  }

  const msg = String(e.message ?? '');
  if (msg.toLowerCase().includes('timeout')) {
    return "That took too long. Check your connection and try again.";
  }

  const status = e.response?.status;
  const raw = extractRawMessage(e.response?.data);

  if (!raw) {
    if (status === 401) return "Email or password doesn't match our records.";
    if (status === 403) return "You can't sign in with this account right now.";
    if (status === 404) return "This sign-in service isn't available. Try again later.";
    if (status === 429) return "Too many attempts. Wait a bit and try again.";
    if (status != null && status >= 500) return "Our servers are having trouble. Please try again soon.";
    return emptyFallback ?? GENERIC;
  }

  return humanize(raw, status);
}
