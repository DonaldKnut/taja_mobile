import { api, buildAuthHeaders } from './client';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export type KycSubmitPayload = {
  businessName: string;
  idType: string;
  idNumber: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  businessType?: string;
  businessRegistrationNumber?: string;
  bankVerificationNumber?: string;
  verifyIdentity?: boolean;
};

const ACCESS_KEY = 'taja_access_token';

async function resolveAccessToken(accessToken?: string): Promise<string | undefined> {
  if (typeof accessToken === 'string' && accessToken.trim().length > 0) {
    return accessToken.trim();
  }

  const fromDefaults = api.defaults.headers.common.Authorization;
  if (typeof fromDefaults === 'string') {
    const raw = fromDefaults.trim();
    if (raw.toLowerCase().startsWith('bearer ')) return raw.slice(7).trim();
    if (raw.length > 0) return raw;
  }

  const stored = await SecureStore.getItemAsync(ACCESS_KEY);
  if (typeof stored === 'string' && stored.trim().length > 0) {
    return stored.trim();
  }

  return undefined;
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data === 'string' && data.trim()) return data.trim();
    if (data && typeof data === 'object') {
      const message = (data as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim()) return message.trim();
      const errorText = (data as { error?: unknown }).error;
      if (typeof errorText === 'string' && errorText.trim()) return errorText.trim();
    }
  }
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return 'Could not submit verification. Try again.';
}

function buildPayloadVariants(payload: KycSubmitPayload): KycSubmitPayload[] {
  const trimmed: KycSubmitPayload = {
    ...payload,
    businessName: payload.businessName.trim(),
    idType: payload.idType.trim(),
    idNumber: payload.idNumber.trim(),
    bankName: payload.bankName.trim(),
    accountNumber: payload.accountNumber.trim(),
    accountName: payload.accountName.trim(),
    businessType: payload.businessType?.trim() || undefined,
  };

  const normalizedIdType =
    trimmed.idType === 'voters_card'
      ? 'national_id'
      : trimmed.idType === 'nin'
        ? 'national_id'
        : trimmed.idType;

  return [
    trimmed,
    {
      ...trimmed,
      idType: normalizedIdType,
    },
  ];
}

/** `POST /api/users/kyc/submit` */
export async function submitKyc(payload: KycSubmitPayload, accessToken?: string): Promise<void> {
  const token = await resolveAccessToken(accessToken);
  const config = token ? { headers: buildAuthHeaders(token) } : undefined;
  const payloads = buildPayloadVariants(payload);
  const endpoints = ['/api/users/kyc/submit', '/api/user/kyc/submit', '/api/kyc/submit'];

  let lastMessage = 'Could not submit verification. Try again.';
  for (const body of payloads) {
    for (const endpoint of endpoints) {
      try {
        await api.post(endpoint, body, config);
        return;
      } catch (error) {
        lastMessage = getErrorMessage(error);
      }
    }
  }

  throw new Error(lastMessage);
}
