import { api, buildAuthHeaders } from './client';

type ApiEnvelope<T> = { success?: boolean; message?: string; data?: T };

/** Shop record from `GET /api/shops/my` (shape may vary; keep index signature loose). */
export type ShopRecord = Record<string, unknown> & {
  _id?: string;
  shopName?: string;
  shopSlug?: string;
  description?: string;
  about?: string;
  tagline?: string;
  logo?: string;
  banner?: string;
  avatar?: string;
  coverImage?: string;
  socialLinks?: Record<string, string>;
  settings?: {
    returnPolicy?: string;
    responseTime?: string;
    [k: string]: unknown;
  };
};

export type ShopListItem = {
  _id: string;
  shopName?: string;
  shopSlug?: string;
  logo?: string;
  description?: string;
  isVerified?: boolean;
  socialLinks?: Record<string, string>;
  owner?: { _id?: string; fullName?: string; avatar?: string };
  stats?: {
    totalProducts?: number;
    followerCount?: number;
    averageRating?: number;
  };
  products?: Array<{
    _id?: string;
    title?: string;
    images?: string[];
    price?: number;
    slug?: string;
  }>;
};

export type ShopsListResponse = {
  shops: ShopListItem[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken.trim()) };
  }
  return undefined;
}

function unwrap<T>(data: unknown): T | null {
  if (data == null) return null;
  if (typeof data === 'object' && 'data' in (data as object)) {
    const d = (data as ApiEnvelope<T>).data;
    return (d ?? null) as T | null;
  }
  return data as T;
}

/** `GET /api/shops/my` — null if none / 404. */
export async function getMyShop(): Promise<ShopRecord | null> {
  try {
    const res = await api.get<ApiEnvelope<ShopRecord> | ShopRecord>('/api/shops/my');
    const body = unwrap<ShopRecord>(res.data);
    if (body && typeof body === 'object' && Object.keys(body).length > 0) {
      return body;
    }
    return null;
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status;
    if (status === 404) return null;
    throw e;
  }
}

/** `POST /api/shops` — mirror web seller setup payload. */
export type CreateShopPayload = {
  shopName: string;
  shopSlug: string;
  description?: string;
  categories?: string[];
  businessInfo?: {
    businessType?: 'individual' | 'registered_business' | string;
    businessName?: string;
    businessAddress?: string;
  };
  socialLinks?: Record<string, string>;
  settings?: {
    responseTime?: string;
    returnPolicy?: string;
    [k: string]: unknown;
  };
};

export async function createShop(payload: CreateShopPayload): Promise<void> {
  await api.post('/api/shops', payload);
}

export type UpdateShopPayload = {
  shopName?: string;
  description?: string;
  about?: string;
  tagline?: string;
  logo?: string;
  banner?: string;
  avatar?: string;
  coverImage?: string;
  socialLinks?: Record<string, string>;
  settings?: {
    returnPolicy?: string;
    responseTime?: string;
    [k: string]: unknown;
  };
};

export async function updateShop(
  shopId: string,
  payload: UpdateShopPayload,
  accessToken?: string,
): Promise<ShopRecord> {
  const res = await api.put(`/api/shops/${encodeURIComponent(shopId)}`, payload, authConfig(accessToken));
  return (unwrap<ShopRecord>(res.data) ?? {}) as ShopRecord;
}

export async function getShops(input: {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  verified?: boolean;
  accessToken?: string;
}): Promise<ShopsListResponse> {
  const res = await api.get('/api/shops', {
    ...(authConfig(input.accessToken) ?? {}),
    params: {
      page: input.page ?? 1,
      limit: input.limit ?? 20,
      search: input.search?.trim() || undefined,
      category: input.category?.trim() || undefined,
      verified: input.verified ? 'true' : undefined,
    },
  });
  const data = unwrap<ShopsListResponse | { shops?: ShopListItem[]; pagination?: ShopsListResponse['pagination'] }>(res.data);
  const shops = Array.isArray((data as { shops?: ShopListItem[] })?.shops) ? (data as { shops: ShopListItem[] }).shops : [];
  const p = (data as { pagination?: ShopsListResponse['pagination'] })?.pagination;
  return {
    shops,
    pagination: {
      page: p?.page ?? 1,
      limit: p?.limit ?? 20,
      total: p?.total ?? shops.length,
      pages: p?.pages ?? 1,
    },
  };
}

export async function getShopBySlug(slug: string, accessToken?: string): Promise<ShopListItem> {
  const res = await api.get(`/api/shops/slug/${encodeURIComponent(slug)}`, authConfig(accessToken));
  const data = unwrap<ShopListItem>(res.data);
  if (!data || typeof data !== 'object') throw new Error('Shop not found');
  return data;
}

export async function getShopById(shopId: string, accessToken?: string): Promise<ShopListItem> {
  const res = await api.get(`/api/shops/${encodeURIComponent(shopId)}`, authConfig(accessToken));
  const data = unwrap<ShopListItem>(res.data);
  if (!data || typeof data !== 'object') throw new Error('Shop not found');
  return data;
}

export async function getShopFollowStatus(shopId: string, accessToken?: string): Promise<boolean> {
  const res = await api.get(`/api/shops/${shopId}/follow`, authConfig(accessToken));
  const data = unwrap<{ isFollowing?: boolean } | boolean>(res.data);
  if (typeof data === 'boolean') return data;
  return Boolean(data?.isFollowing);
}

export async function followShop(shopId: string, accessToken?: string): Promise<boolean> {
  const res = await api.post(`/api/shops/${shopId}/follow`, {}, authConfig(accessToken));
  const data = unwrap<{ isFollowing?: boolean } | boolean>(res.data);
  if (typeof data === 'boolean') return data;
  return Boolean(data?.isFollowing ?? true);
}

export async function unfollowShop(shopId: string, accessToken?: string): Promise<boolean> {
  const res = await api.delete(`/api/shops/${shopId}/follow`, authConfig(accessToken));
  const data = unwrap<{ isFollowing?: boolean } | boolean>(res.data);
  if (typeof data === 'boolean') return data;
  return Boolean(data?.isFollowing ?? false);
}
