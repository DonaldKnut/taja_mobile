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

export type UserAddress = {
  _id?: string;
  id?: string;
  fullName?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  country?: string;
  isDefault?: boolean;
};

export async function listAddresses(accessToken?: string): Promise<UserAddress[]> {
  const res = await api.get('/api/users/addresses', authConfig(accessToken));
  const data = unwrap<UserAddress[] | { addresses?: UserAddress[] }>(res.data);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.addresses) ? data.addresses : [];
}

export async function createAddress(payload: UserAddress, accessToken?: string): Promise<UserAddress> {
  const line1 = String(payload.addressLine1 ?? '').trim();
  const city = String(payload.city ?? '').trim();
  const state = String(payload.state ?? '').trim();
  const fullName = String(payload.fullName ?? 'Customer').trim() || 'Customer';
  const phone = String(payload.phone ?? '00000000000').trim() || '00000000000';
  const body = {
    ...payload,
    fullName,
    phone,
    addressLine1: line1,
    line1,
    city,
    state,
    country: String(payload.country ?? 'Nigeria'),
  };
  const res = await api.post('/api/users/addresses', body, authConfig(accessToken));
  return unwrap<UserAddress>(res.data);
}

export async function updateAddress(addressId: string, payload: UserAddress, accessToken?: string): Promise<UserAddress> {
  const res = await api.put(`/api/users/addresses/${encodeURIComponent(addressId)}`, payload, authConfig(accessToken));
  return unwrap<UserAddress>(res.data);
}

export async function deleteAddress(addressId: string, accessToken?: string): Promise<void> {
  await api.delete(`/api/users/addresses/${encodeURIComponent(addressId)}`, authConfig(accessToken));
}
