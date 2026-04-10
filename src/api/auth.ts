import { api, buildAuthHeaders } from './client';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export type KycStatus = 'not_started' | 'pending' | 'approved' | 'rejected';

/** Normalized from API `user` (supports `_id` from Mongo-style backends). */
export interface AuthUser {
  _id: string;
  email: string;
  fullName?: string;
  phone?: string;
  role: 'buyer' | 'seller' | 'admin';
  /** Server sets true after register, Google body, or `select-role`. */
  roleSelected?: boolean;
  avatar?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  accountStatus?: string;
  kyc?: {
    status?: KycStatus;
  };
}

export interface AuthResponse {
  tokens: AuthTokens;
  user: AuthUser;
}

export interface RegisterResult {
  userId?: string;
  email: string;
  emailSent?: boolean;
}

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

type ApiSessionPayload = {
  token: string;
  refreshToken: string;
  user: Record<string, unknown>;
};

function sessionFromAxiosResponse(res: { data: ApiEnvelope<ApiSessionPayload> }): AuthResponse {
  const d = res.data?.data;
  if (!d?.token || !d?.refreshToken || !d?.user) {
    const msg = res.data?.message ?? 'Invalid authentication response';
    throw new Error(msg);
  }
  return toAuthResponse(d);
}

function parseKyc(raw: Record<string, unknown>): AuthUser['kyc'] | undefined {
  const k = raw.kyc;
  if (k && typeof k === 'object' && 'status' in k) {
    const st = String((k as { status?: string }).status ?? '');
    if (st === 'not_started' || st === 'pending' || st === 'approved' || st === 'rejected') {
      return { status: st };
    }
  }
  const flat = raw.kycStatus;
  if (typeof flat === 'string') {
    if (
      flat === 'not_started' ||
      flat === 'pending' ||
      flat === 'approved' ||
      flat === 'rejected'
    ) {
      return { status: flat };
    }
  }
  return undefined;
}

/**
 * After `GET /me`, keep fields the server omitted so we don’t wipe the session
 * (login/verify already gave email, ids, role).
 */
export function mergeAuthUser(cached: AuthUser | null, server: AuthUser): AuthUser {
  if (!cached) return server;
  return {
    ...cached,
    ...server,
    _id: server._id || cached._id,
    email: server.email || cached.email,
    fullName: server.fullName ?? cached.fullName,
    phone: server.phone ?? cached.phone,
    role: server.role || cached.role,
    roleSelected:
      server.roleSelected !== undefined ? server.roleSelected : cached.roleSelected,
    avatar: server.avatar ?? cached.avatar,
    emailVerified: server.emailVerified ?? cached.emailVerified,
    phoneVerified: server.phoneVerified ?? cached.phoneVerified,
    accountStatus: server.accountStatus ?? cached.accountStatus,
    kyc: server.kyc ?? cached.kyc,
  };
}

/** Map `/me`, login, verify, or Google payloads into `AuthUser`. */
export function mapUser(raw: Record<string, unknown>): AuthUser {
  const id = String(raw._id ?? raw.userId ?? raw.id ?? raw.email ?? '');
  const role = (raw.role as AuthUser['role']) || 'buyer';
  const roleSelected =
    typeof raw.roleSelected === 'boolean'
      ? raw.roleSelected
      : role === 'admin'
        ? true
        : undefined;
  return {
    _id: id,
    email: String(raw.email ?? ''),
    fullName: raw.fullName != null ? String(raw.fullName) : undefined,
    phone: raw.phone != null ? String(raw.phone) : undefined,
    role,
    roleSelected,
    avatar: raw.avatar != null ? String(raw.avatar) : undefined,
    emailVerified: typeof raw.emailVerified === 'boolean' ? raw.emailVerified : undefined,
    phoneVerified: typeof raw.phoneVerified === 'boolean' ? raw.phoneVerified : undefined,
    accountStatus: raw.accountStatus != null ? String(raw.accountStatus) : undefined,
    kyc: parseKyc(raw),
  };
}

function toAuthResponse(payload: ApiSessionPayload): AuthResponse {
  return {
    tokens: {
      accessToken: payload.token,
      refreshToken: payload.refreshToken,
    },
    user: mapUser(payload.user),
  };
}

/** Email / password sign-in — `POST /api/auth/login` */
export async function login(
  email: string,
  password: string,
  rememberMe = true,
): Promise<AuthResponse> {
  const res = await api.post<ApiEnvelope<ApiSessionPayload>>('/api/auth/login', {
    email,
    password,
    rememberMe,
  });
  return sessionFromAxiosResponse(res);
}

/** Register — `POST /api/auth/register` (returns session only after verify, not here). */
export async function register(input: {
  fullName: string;
  email: string;
  password: string;
  role?: 'buyer' | 'seller';
  referralCode?: string;
}): Promise<RegisterResult> {
  const res = await api.post<
    ApiEnvelope<{ userId?: string; email?: string; emailSent?: boolean }> & { emailSent?: boolean }
  >('/api/auth/register', input);
  const body = res.data;
  const inner = body.data;
  return {
    userId: inner?.userId,
    email: inner?.email ?? input.email,
    emailSent: inner?.emailSent ?? body.emailSent ?? true,
  };
}

/** Verify email code — `POST /api/auth/verify-email` */
export async function verifyEmail(email: string, code: string): Promise<AuthResponse> {
  const res = await api.post<ApiEnvelope<ApiSessionPayload>>('/api/auth/verify-email', {
    email,
    code,
  });
  return sessionFromAxiosResponse(res);
}

/** Resend verification — `POST /api/auth/send-email-verification` */
export async function resendVerificationEmail(email: string): Promise<void> {
  await api.post('/api/auth/send-email-verification', { email });
}

/** Google (Expo id_token) — `POST /api/v1/auth/google` */
export async function signInWithGoogle(
  idToken: string,
  role?: 'buyer' | 'seller',
): Promise<AuthResponse> {
  const res = await api.post<ApiEnvelope<ApiSessionPayload>>('/api/v1/auth/google', {
    idToken,
    ...(role ? { role } : {}),
  });
  return sessionFromAxiosResponse(res);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await api.post('/api/auth/forgot-password', { email });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await api.post('/api/auth/reset-password', { token, password });
}

/** Server logout — call before clearing local session. */
export async function logoutOnServer(accessToken: string, refreshToken?: string): Promise<void> {
  await api.post(
    '/api/auth/logout',
    refreshToken ? { refreshToken } : {},
    {
      headers: buildAuthHeaders(accessToken),
    },
  );
}
