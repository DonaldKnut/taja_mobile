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

export type WalletBalance = {
  availableBalance?: number;
  balance?: number;
  heldBalance?: number;
  escrowBalance?: number;
};

export type WalletTransaction = {
  _id?: string;
  id?: string;
  type?: string;
  amount?: number;
  status?: string;
  description?: string;
  createdAt?: string;
};

export async function getWalletBalance(accessToken?: string): Promise<WalletBalance> {
  const res = await api.get('/api/wallet/balance', authConfig(accessToken));
  return unwrap<WalletBalance>(res.data) ?? {};
}

export async function getWalletTransactions(input?: {
  accessToken?: string;
  limit?: number;
}): Promise<WalletTransaction[]> {
  const res = await api.get('/api/wallet/transactions', {
    ...(authConfig(input?.accessToken) ?? {}),
    params: { limit: input?.limit ?? 25 },
  });
  const data = unwrap<WalletTransaction[] | { transactions?: WalletTransaction[] }>(res.data);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.transactions) ? data.transactions : [];
}

export async function fundWallet(amount: number, accessToken?: string): Promise<{ paymentUrl?: string }> {
  const res = await api.post('/api/wallet/fund', { amount }, authConfig(accessToken));
  const data = unwrap<{ paymentUrl?: string } | { data?: { paymentUrl?: string } }>(res.data);
  if (data && typeof data === 'object' && 'paymentUrl' in data) return data as { paymentUrl?: string };
  const nested = (data as { data?: { paymentUrl?: string } })?.data;
  return { paymentUrl: nested?.paymentUrl };
}

