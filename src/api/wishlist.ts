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

export type WishlistItem = {
  _id?: string;
  productId?: string;
  title?: string;
  price?: number;
  images?: string[];
};

export async function getWishlist(accessToken?: string): Promise<WishlistItem[]> {
  const res = await api.get('/api/wishlist', authConfig(accessToken));
  const data = unwrap<WishlistItem[] | { items?: WishlistItem[] }>(res.data);
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.items) ? data.items : [];
}

export async function addWishlist(productId: string, accessToken?: string): Promise<void> {
  await api.post('/api/wishlist', { productId }, authConfig(accessToken));
}

export async function removeWishlist(productId: string, accessToken?: string): Promise<void> {
  await api.delete(`/api/wishlist/${encodeURIComponent(productId)}`, authConfig(accessToken));
}
