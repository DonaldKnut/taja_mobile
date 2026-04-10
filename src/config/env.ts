/**
 * API origin only — no trailing slash. Paths in `@api/*` include `/api/...`.
 * @see EXPO_PUBLIC_API_BASE_URL (e.g. https://www.tajaapp.shop)
 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://www.tajaapp.shop').replace(
  /\/+$/,
  '',
);

/**
 * Google **Web application** OAuth client ID (same as server `GOOGLE_CLIENT_ID`).
 * Used for token verification audience and as fallback when native client IDs are unset.
 */
export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
  '';

/**
 * **Android** OAuth client (Google Cloud → Credentials → OAuth 2.0 Client ID → Android).
 * Package: `com.taja.mobile` (see `app.json`). Add your debug/release SHA-1.
 * `expo-auth-session` requires this on Android; falls back to web client if unset (Google may reject — create an Android client).
 */
export const GOOGLE_ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || GOOGLE_WEB_CLIENT_ID;

/**
 * **iOS** OAuth client when you ship an iOS build; falls back to web client if unset.
 */
export const GOOGLE_IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || GOOGLE_WEB_CLIENT_ID;
