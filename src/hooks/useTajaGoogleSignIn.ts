import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import * as Google from '../shims/expoAuthSessionGoogle';
import { signInWithGoogle, type AuthResponse } from '@api/auth';
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
} from '@config/env';

WebBrowser.maybeCompleteAuthSession();

type Role = 'buyer' | 'seller';

/**
 * Google ID token via `expo-auth-session`, then `POST /api/v1/auth/google`.
 * Mount only when `GOOGLE_WEB_CLIENT_ID` is set (see `GoogleSignInRow`).
 */
export function useTajaGoogleSignIn(
  onAuthenticated: (session: AuthResponse) => Promise<void>,
  role: Role = 'buyer',
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onAuthRef = useRef(onAuthenticated);
  onAuthRef.current = onAuthenticated;

  const webClientId = GOOGLE_WEB_CLIENT_ID.trim();
  const androidClientId = GOOGLE_ANDROID_CLIENT_ID.trim();
  const iosClientId = GOOGLE_IOS_CLIENT_ID.trim();

  /** iOS Expo Go: force a stable scheme Google can whitelist (see dev log below). */
  const googleRedirectUriOptions =
    Platform.OS === 'ios'
      ? ({ scheme: 'host.exp.exponent' as const, path: 'oauthredirect' } as const)
      : undefined;

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest(
    {
      webClientId,
      androidClientId,
      iosClientId,
      language: 'en',
    },
    googleRedirectUriOptions ?? {},
  );

  const loggedRedirectRef = useRef(false);
  useEffect(() => {
    if (!__DEV__ || !request || loggedRedirectRef.current) return;
    loggedRedirectRef.current = true;
    const uri = request.redirectUri;
    const pkg = Constants.expoConfig?.android?.package ?? 'com.taja.mobile';
    console.log(
      '[Taja Google OAuth] redirect_uri this build sends to Google:\n',
      uri,
      '\n\nDo NOT add exp://... to Google Cloud — Google does not allow it.\n',
      'In Google Cloud → Web client → Authorized redirect URIs, add:\n',
      `  • ${pkg}:/oauthredirect   (dev / production builds)\n`,
      '  • host.exp.exponent:/oauthredirect   (Expo Go on iPhone only)\n',
      'Android Expo Go still uses an exp:// redirect that Google cannot register; use a dev build or a device/emulator with your real app id for Google sign-in there.',
    );
  }, [request]);

  const exchangeRef = useRef(false);

  useEffect(() => {
    if (!response || response.type !== 'success') {
      return;
    }
    if (exchangeRef.current) {
      return;
    }
    const idToken =
      response.params.id_token ||
      (response.authentication as { idToken?: string } | null)?.idToken;
    if (!idToken) {
      setError('Google did not return an ID token. Check redirect URIs in Google Cloud Console.');
      return;
    }
    exchangeRef.current = true;
    setBusy(true);
    setError(null);
    (async () => {
      try {
        const session = await signInWithGoogle(idToken, role);
        await onAuthRef.current(session);
      } catch (e: unknown) {
        const msg =
          (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          (e as Error)?.message ||
          'Google sign-in failed.';
        setError(String(msg));
        exchangeRef.current = false;
      } finally {
        setBusy(false);
      }
    })();
  }, [response, role]);

  useEffect(() => {
    if (response?.type === 'error') {
      const msg =
        response.error?.message ||
        response.params?.error_description ||
        response.params?.error ||
        'Google sign-in failed.';
      setError(String(msg));
    }
    if (response?.type === 'cancel' || response?.type === 'dismiss') {
      setBusy(false);
    }
  }, [response]);

  const prompt = useCallback(async () => {
    if (!webClientId) {
      setError('Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env');
      return;
    }
    if (!request) {
      setError('Google sign-in is not ready yet. Try again in a moment.');
      return;
    }
    setError(null);
    exchangeRef.current = false;
    setBusy(true);
    try {
      await promptAsync();
    } catch (e) {
      setError((e as Error)?.message ?? 'Could not open Google sign-in.');
    } finally {
      setBusy(false);
    }
  }, [webClientId, request, promptAsync]);

  return {
    promptGoogleSignIn: prompt,
    googleBusy: busy,
    googleError: error,
    clearGoogleError: () => setError(null),
  };
}
