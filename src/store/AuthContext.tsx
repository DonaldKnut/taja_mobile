import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { setAuthToken } from '@api/client';
import { logoutOnServer } from '@api/auth';
import { fetchCurrentUserFlexible } from '@api/users';
import {
  mergeAuthUser,
  type AuthResponse,
  type AuthTokens,
  type AuthUser,
} from '@api/auth';
import { authLog, authLogAxiosError, authLogUser } from '@lib/authDebug';

interface AuthContextValue {
  user: AuthUser | null;
  tokens: AuthTokens | null;
  isLoading: boolean;
  setAuth: (payload: AuthResponse | null) => Promise<void>;
  /** Reload profile from `GET /api/users/me` (routing, post-mutation). */
  refreshUser: () => Promise<AuthUser | null>;
  /** Merge a server user payload into session + SecureStore (e.g. after `PUT /api/auth/profile`). */
  mergeAndPersistUser: (server: AuthUser) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const ACCESS_KEY = 'taja_access_token';
const REFRESH_KEY = 'taja_refresh_token';
const USER_KEY = 'taja_user';

export function AuthProvider({
  children,
  queryClient,
}: {
  children: React.ReactNode;
  queryClient: QueryClient;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const tokensRef = useRef<AuthTokens | null>(null);
  tokensRef.current = tokens;
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;

  useEffect(() => {
    (async () => {
      try {
        const [accessToken, refreshToken, userJson] = await Promise.all([
          SecureStore.getItemAsync(ACCESS_KEY),
          SecureStore.getItemAsync(REFRESH_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);

        if (accessToken && refreshToken && userJson) {
          const parsedUser = JSON.parse(userJson) as AuthUser;
          userRef.current = parsedUser;
          tokensRef.current = { accessToken, refreshToken };
          setUser(parsedUser);
          setTokens({ accessToken, refreshToken });
          setAuthToken(accessToken);
          authLog('hydrate: restored session from SecureStore');
          authLogUser('hydrate: user', parsedUser);
        } else {
          setAuthToken(undefined);
          authLog('hydrate: no stored session');
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const logout = useCallback(async () => {
    authLog('logout: clearing local session');
    const accessToken = tokensRef.current?.accessToken;
    const refreshToken = tokensRef.current?.refreshToken;
    userRef.current = null;
    tokensRef.current = null;
    setUser(null);
    setTokens(null);
    setAuthToken(undefined);
    if (accessToken) {
      try {
        await logoutOnServer(accessToken, refreshToken);
      } catch {
        /* still clear locally */
      }
    }
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
    queryClient.clear();
  }, [queryClient]);

  const mergeAndPersistUser = useCallback(async (server: AuthUser): Promise<AuthUser> => {
    const cached = userRef.current;
    const u = mergeAuthUser(cached, server);
    setUser(u);
    userRef.current = u;
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(u));
    authLogUser('mergeAndPersistUser: saved', u);
    return u;
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const access = tokensRef.current?.accessToken;
    if (!access) {
      authLog('refreshUser: no access token in ref');
      return null;
    }
    setAuthToken(access);
    authLog('refreshUser: access token ready', {
      tokenType: typeof access,
      tokenLength: access.length,
    });
    authLog('refreshUser: GET /api/users/me …');
    try {
      const server = await fetchCurrentUserFlexible(access);
      const cached = userRef.current;
      const u = mergeAuthUser(cached, server);
      authLogUser('refreshUser: server user (pre-merge sample)', server);
      if (!u.email && !cached?.email) {
        authLog('refreshUser: merged user has no email; using cache if any');
        return cached && (cached.email || cached._id) ? cached : null;
      }
      setUser(u);
      userRef.current = u;
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(u));
      authLogUser('refreshUser: merged + saved', u);
      return u;
    } catch (e: unknown) {
      authLogAxiosError('refreshUser: profile fetch failed', e);
      const status = axios.isAxiosError(e) ? e.response?.status : undefined;
      const data = axios.isAxiosError(e) ? e.response?.data : undefined;
      const message =
        data && typeof data === 'object' && data != null && 'message' in data
          ? String((data as { message: unknown }).message)
          : '';
      const usersApiAuthMismatch = status === 401 && /no token provided/i.test(message);

      if (status === 401 || status === 403) {
        const cached = userRef.current;
        if (usersApiAuthMismatch && cached && (cached.email || cached._id)) {
          authLog(
            'refreshUser: 401 "No token provided" on users API — keeping local session (use /api/auth/* or fix server)',
          );
          authLogUser('refreshUser: returning cached user', cached);
          return cached;
        }
        authLog('refreshUser: unauthorized → logout');
        await logout();
        return null;
      }
      const cached = userRef.current;
      if (cached && (cached.email || cached._id)) {
        authLogUser('refreshUser: using cached user after error', cached);
        return cached;
      }
      authLog('refreshUser: no cache to fall back to');
      return null;
    }
  }, [logout]);

  const setAuth = async (payload: AuthResponse | null) => {
    if (!payload) {
      await logout();
      return;
    }

    const { tokens: nextTokens, user: nextUser } = payload;
    authLogUser('setAuth: applying session', nextUser);
    userRef.current = nextUser;
    tokensRef.current = nextTokens;
    setUser(nextUser);
    setTokens(nextTokens);
    setAuthToken(nextTokens.accessToken);

    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, nextTokens.accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, nextTokens.refreshToken),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(nextUser)),
    ]);
    authLog('setAuth: SecureStore write OK → expect MainNavigator');
  };

  const value: AuthContextValue = {
    user,
    tokens,
    isLoading,
    setAuth,
    refreshUser,
    mergeAndPersistUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

