import axios from 'axios';
import type { AuthUser } from '@api/auth';

/**
 * Auth pipeline tracing. On in dev; set EXPO_PUBLIC_DEBUG_AUTH=1 to force on in release builds.
 * Never logs passwords or tokens.
 */
export const AUTH_DEBUG =
  (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_DEBUG_AUTH === '1';

export function authLog(tag: string, payload?: Record<string, unknown>): void {
  if (!AUTH_DEBUG) return;
  if (payload) {
    console.log(`[TajaAuth] ${tag}`, payload);
  } else {
    console.log(`[TajaAuth] ${tag}`);
  }
}

export function authLogUser(tag: string, u: AuthUser | null): void {
  if (!AUTH_DEBUG) return;
  console.log(`[TajaAuth] ${tag}`, {
    email: u?.email,
    _id: u?._id,
    role: u?.role,
    roleSelected: u?.roleSelected,
    hasPhone: Boolean(u?.phone?.trim()),
    fullNameLen: u?.fullName?.trim()?.length ?? 0,
    emailVerified: u?.emailVerified,
  });
}

export function authLogAxiosError(tag: string, e: unknown): void {
  if (!AUTH_DEBUG) return;
  if (axios.isAxiosError(e)) {
    console.log(`[TajaAuth] ${tag}`, {
      message: e.message,
      code: e.code,
      status: e.response?.status,
      data: e.response?.data,
    });
  } else if (e instanceof Error) {
    console.log(`[TajaAuth] ${tag}`, { message: e.message });
  } else {
    console.log(`[TajaAuth] ${tag}`, { error: String(e) });
  }
}
