import axios, { type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@config/env';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function isFormDataBody(data: unknown): boolean {
  if (data == null) return false;
  if (typeof FormData !== 'undefined' && data instanceof FormData) return true;
  return typeof (data as { append?: unknown }).append === 'function';
}

/**
 * Default `Content-Type: application/json` breaks `POST /api/upload` (multipart).
 * RN must send multipart with a boundary; stripping Content-Type lets the native stack set it.
 */
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!isFormDataBody(config.data)) return config;
  const h = config.headers;
  if (!h) return config;
  if (typeof h.delete === 'function') {
    h.delete('Content-Type');
    h.delete('content-type');
  }
  const plain = h as unknown as Record<string, unknown>;
  delete plain['Content-Type'];
  delete plain['content-type'];
  return config;
});

export function buildAuthHeaders(token: string) {
  const t = token.trim();
  return { Authorization: `Bearer ${t}` };
}

export function setAuthToken(token?: string) {
  if (token) {
    Object.assign(api.defaults.headers.common, buildAuthHeaders(token));
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

