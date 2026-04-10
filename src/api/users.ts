import axios from 'axios';
import { api, buildAuthHeaders } from '@api/client';
import type { AuthUser } from './auth';
import { mapUser } from './auth';
import { authLog, authLogAxiosError } from '@lib/authDebug';

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

/** Unwrap nested API envelopes until we see user-like fields (email / id). */
function unwrapUser(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') {
    return {};
  }
  let cur: unknown = body;
  for (let depth = 0; depth < 6; depth += 1) {
    if (!cur || typeof cur !== 'object') {
      break;
    }
    const o = cur as Record<string, unknown>;
    if (
      o.email != null ||
      o._id != null ||
      o.id != null ||
      o.userId != null ||
      typeof o.role === 'string'
    ) {
      return o;
    }
    const next = o.data ?? o.user ?? o.profile ?? o.payload;
    if (next === cur || next == null) {
      break;
    }
    cur = next;
  }
  return (cur && typeof cur === 'object' ? cur : body) as Record<string, unknown>;
}

/**
 * `GET /api/users/me` — canonical profile for routing (phone, roleSelected, kyc, …).
 * Pass `accessToken` so the header is set even if `setAuthToken` hasn’t updated axios defaults yet (login race).
 */
export async function fetchCurrentUser(accessToken?: string): Promise<AuthUser> {
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  authLog('fetchCurrentUser: request config', {
    hasAccessToken: Boolean(accessToken),
    tokenType: accessToken == null ? 'undefined' : typeof accessToken,
    tokenLength: typeof accessToken === 'string' ? accessToken.length : undefined,
    hasAuthorizationHeader: Boolean(headers?.Authorization),
  });
  const res = await api.request<ApiEnvelope<Record<string, unknown>> | Record<string, unknown>>({
    url: '/api/users/me',
    method: 'GET',
    ...(headers ? { headers } : {}),
  });
  const raw = unwrapUser(res.data);
  return mapUser(raw);
}

/**
 * Some deployments protect `/api/users/me` with different auth than `/api/auth/*`.
 * After login JWT works for auth routes but `/api/users/me` may still return "No token provided".
 */
export async function fetchAuthProfileUser(accessToken: string): Promise<AuthUser> {
  const headers = buildAuthHeaders(accessToken);
  authLog('fetchAuthProfileUser: GET /api/auth/profile …');
  const res = await api.request<ApiEnvelope<Record<string, unknown>> | Record<string, unknown>>({
    url: '/api/auth/profile',
    method: 'GET',
    headers,
  });
  const raw = unwrapUser(res.data);
  return mapUser(raw);
}

/** Try `GET /api/users/me`, then `GET /api/auth/profile` on 401/403. */
export async function fetchCurrentUserFlexible(accessToken: string): Promise<AuthUser> {
  try {
    return await fetchCurrentUser(accessToken);
  } catch (e: unknown) {
    const status = axios.isAxiosError(e) ? e.response?.status : undefined;
    if (status !== 401 && status !== 403) {
      throw e;
    }
    authLog('fetchCurrentUser: users/me rejected auth → try GET /api/auth/profile');
    try {
      return await fetchAuthProfileUser(accessToken);
    } catch (e2: unknown) {
      authLogAxiosError('fetchAuthProfileUser: GET /api/auth/profile failed', e2);
      throw e;
    }
  }
}

/** `PUT /api/users/me` — onboarding profile (fullName, phone). */
export async function updateUserMe(body: {
  fullName?: string;
  phone?: string;
}, accessToken?: string): Promise<AuthUser> {
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  authLog('updateUserMe: request config', {
    hasAccessToken: Boolean(accessToken),
    tokenType: accessToken == null ? 'undefined' : typeof accessToken,
    tokenLength: typeof accessToken === 'string' ? accessToken.length : undefined,
    hasAuthorizationHeader: Boolean(headers?.Authorization),
  });
  try {
    const res = await api.put<ApiEnvelope<Record<string, unknown>> | Record<string, unknown>>(
      '/api/users/me',
      body,
      headers ? { headers } : undefined,
    );
    const raw = unwrapUser(res.data);
    return mapUser(raw);
  } catch (e: unknown) {
    authLogAxiosError('updateUserMe: request failed', e);
    throw e;
  }
}

export type SelectRoleResponse = {
  role: AuthUser['role'];
  roleSelected: boolean;
};

/** `POST /api/users/select-role` */
export async function selectUserRole(
  role: 'buyer' | 'seller',
  accessToken?: string,
): Promise<SelectRoleResponse> {
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  const res = await api.post<
    ApiEnvelope<{ role?: string; roleSelected?: boolean }> & {
      role?: string;
      roleSelected?: boolean;
    }
  >('/api/users/select-role', { role }, headers ? { headers } : undefined);
  const body = res.data;
  const inner = body?.data ?? body;
  return {
    role: (inner?.role as AuthUser['role']) || role,
    roleSelected: inner?.roleSelected !== false,
  };
}

/** `PUT /api/auth/profile` — profile updates on the same auth stack as login (web parity). */
export async function updateAuthProfile(
  body: { phone?: string; fullName?: string },
  accessToken?: string,
): Promise<AuthUser> {
  if (!body.phone && !body.fullName) {
    throw new Error('updateAuthProfile: provide phone and/or fullName');
  }
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  authLog('updateAuthProfile: PUT /api/auth/profile', {
    hasPhone: Boolean(body.phone),
    hasFullName: Boolean(body.fullName),
    hasAccessToken: Boolean(accessToken),
  });
  try {
    const res = await api.put<ApiEnvelope<Record<string, unknown>> | Record<string, unknown>>(
      '/api/auth/profile',
      body,
      headers ? { headers } : undefined,
    );
    const raw = unwrapUser(res.data);
    return mapUser(raw);
  } catch (e: unknown) {
    authLogAxiosError('updateAuthProfile: request failed', e);
    throw e;
  }
}
