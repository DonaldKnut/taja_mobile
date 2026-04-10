import { api, buildAuthHeaders } from './client';

type ApiEnvelope<T> = { success?: boolean; message?: string; data?: T };

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken.trim()) };
  }
  return undefined;
}

function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'data' in (data as object)) {
    return (((data as ApiEnvelope<T>).data ?? data) as T);
  }
  return data as T;
}

export type ReferralSummary = {
  referralCode?: string;
  referralLink?: string;
  referredUsers?: number;
  earned?: number;
  pending?: number;
};

export type ReferredUser = {
  _id?: string;
  id?: string;
  fullName?: string;
  email?: string;
  createdAt?: string;
  status?: string;
};

export async function getMyReferralSummary(accessToken?: string): Promise<ReferralSummary> {
  const res = await api.get('/api/referrals/me', authConfig(accessToken));
  return unwrap<ReferralSummary>(res.data) ?? {};
}

export async function getReferredUsers(accessToken?: string): Promise<ReferredUser[]> {
  const res = await api.get('/api/referrals/referred-users', authConfig(accessToken));
  const data = unwrap<ReferredUser[] | { users?: ReferredUser[] }>(res.data);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.users) ? data.users : [];
}

export async function applyReferralCode(referralCode: string, accessToken?: string): Promise<void> {
  await api.post('/api/referrals/apply', { referralCode }, authConfig(accessToken));
}

