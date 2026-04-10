import { API_BASE_URL } from '@config/env';
import { api, buildAuthHeaders } from './client';

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken) };
  }
  return undefined;
}

function unwrap<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'data' in (raw as object)) {
    return ((raw as ApiEnvelope<T>).data ?? (raw as T)) as T;
  }
  return raw as T;
}

export type IdentityVerifyRequest = {
  idType: 'nin' | 'passport' | 'drivers_license' | 'national_id';
  idNumber: string;
  firstName?: string;
  lastName?: string;
};

export type IdentityVerifyResponse = {
  success?: boolean;
  verified?: boolean;
  requiresManualVerification?: boolean;
  provider?: string;
  message?: string;
  data?: { fullName?: string };
};

export async function verifyIdentity(
  body: IdentityVerifyRequest,
  accessToken?: string,
): Promise<IdentityVerifyResponse> {
  const res = await api.post('/api/verify/identity', body, authConfig(accessToken));
  return res.data as IdentityVerifyResponse;
}

export type SellerCategory = {
  _id: string;
  name: string;
  slug?: string;
  parent?: string;
  subcategories?: SellerCategory[];
};

export type SellerProductListItem = {
  _id: string;
  title?: string;
  slug?: string;
  price?: number;
  status?: string;
  images?: string[];
  inventory?: {
    quantity?: number;
    stock?: number;
  };
};

function normalizeCategory(raw: Record<string, unknown>): SellerCategory | null {
  const _id = typeof raw._id === 'string' ? raw._id : typeof raw.id === 'string' ? raw.id : '';
  const name = typeof raw.name === 'string' ? raw.name : '';
  if (!_id || !name) return null;
  const slug = typeof raw.slug === 'string' ? raw.slug : undefined;
  const parent = typeof raw.parent === 'string' ? raw.parent : undefined;
  const subs = raw.subcategories;
  const subcategories = Array.isArray(subs)
    ? (subs as Record<string, unknown>[]).map(normalizeCategory).filter(Boolean) as SellerCategory[]
    : undefined;
  return { _id, name, slug, parent, subcategories };
}

export async function getSellerCategories(accessToken?: string): Promise<SellerCategory[]> {
  const res = await api.get('/api/seller/categories', authConfig(accessToken));
  const data = unwrap<SellerCategory[] | { categories?: unknown[] } | unknown[]>(res.data);
  const list = Array.isArray(data) ? data : Array.isArray((data as { categories?: unknown[] }).categories)
    ? (data as { categories: unknown[] }).categories
    : [];
  return list
    .map((item) => (item && typeof item === 'object' ? normalizeCategory(item as Record<string, unknown>) : null))
    .filter(Boolean) as SellerCategory[];
}

export async function listSellerProducts(input?: {
  accessToken?: string;
  page?: number;
  limit?: number;
  search?: string;
}): Promise<SellerProductListItem[]> {
  const res = await api.get('/api/seller/products', {
    ...(authConfig(input?.accessToken) ?? {}),
    params: {
      page: input?.page ?? 1,
      limit: input?.limit ?? 20,
      search: input?.search?.trim() || undefined,
    },
  });
  const data = unwrap<
    | SellerProductListItem[]
    | { products?: SellerProductListItem[] }
    | { items?: SellerProductListItem[] }
  >(res.data);
  if (Array.isArray(data)) return data;
  if (Array.isArray((data as { products?: SellerProductListItem[] })?.products)) {
    return (data as { products: SellerProductListItem[] }).products;
  }
  if (Array.isArray((data as { items?: SellerProductListItem[] })?.items)) {
    return (data as { items: SellerProductListItem[] }).items;
  }
  return [];
}

export type UploadedAsset = {
  url: string;
  key?: string;
  filename?: string;
  size?: number;
  type?: string;
};

export async function uploadAsset(
  fileUri: string,
  kind: 'product' | 'general' | 'logo' | 'banner',
  accessToken?: string,
): Promise<UploadedAsset> {
  const filename = fileUri.split('/').pop() || `${kind}-${Date.now()}.jpg`;
  const ext = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() : 'jpg';
  const mime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';

  const form = new FormData();
  form.append('type', kind);
  form.append(
    'file',
    {
      uri: fileUri,
      name: filename,
      type: mime,
    } as never,
  );
  const uploadUrl = `${API_BASE_URL}/api/upload`;
  const authHeaders = accessToken ? buildAuthHeaders(accessToken) : {};

  console.info('[uploadAsset] request', {
    url: uploadUrl,
    kind,
    uri: fileUri,
    name: filename,
    type: mime,
  });

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      ...authHeaders,
      // DO NOT set Content-Type manually for RN multipart.
    },
    body: form,
  });

  const raw = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (raw as { message?: unknown }).message === 'string'
        ? String((raw as { message: string }).message)
        : `Upload failed (${res.status})`;
    throw new Error(msg);
  }

  const data = unwrap<
    | { url?: string; secureUrl?: string; key?: string; filename?: string; size?: number; type?: string }
    | { file?: { url?: string; secureUrl?: string; key?: string; filename?: string; size?: number; type?: string } }
    | string
  >(raw);

  if (typeof data === 'string' && data.trim()) return { url: data.trim() };

  const fileBlock =
    data && typeof data === 'object' && ('url' in (data as object) || 'secureUrl' in (data as object))
      ? (data as { url?: string; secureUrl?: string; key?: string; filename?: string; size?: number; type?: string })
      : (data as { file?: UploadedAsset })?.file;

  const url = fileBlock?.url || (fileBlock as { secureUrl?: string } | undefined)?.secureUrl || '';
  if (!url) throw new Error('Upload failed — no image URL returned.');
  return { ...(fileBlock as UploadedAsset), url };
}

export type ProductVariantPayload = {
  name: string;
  sku?: string;
  price?: number;
  compareAtPrice?: number;
  stock?: number;
  weight?: number;
  image?: string;
  options?: Record<string, string>;
  active?: boolean;
};

export type ProductCondition = 'new' | 'like-new' | 'good' | 'fair' | 'poor';

export type CreateProductShippingPayload = {
  weight?: number;
  freeShipping?: boolean;
  shippingCost?: number;
  costPerKg?: number | null;
  processingTime?: string;
};

export type CreateProductSeoPayload = {
  tags?: string[];
  metaTitle?: string;
  metaDescription?: string;
};

export type CreateProductPayload = {
  title: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  currency?: string;
  condition?: ProductCondition;
  compareAtPrice?: number;
  inventory?: { quantity?: number; sku?: string; trackQuantity?: boolean; moq?: number };
  shipping?: CreateProductShippingPayload;
  seo?: CreateProductSeoPayload;
  variants?: ProductVariantPayload[];
  status?: 'draft' | 'active';
};

export type SellerAnalyticsPeriod = '7d' | '30d' | '90d' | '1y' | 'all';

export type SellerAnalyticsStats = {
  totalRevenue?: number;
  totalOrders?: number;
  totalProducts?: number;
  averageRating?: number;
  reviewCount?: number;
  followerCount?: number;
  revenueChange?: number;
  ordersChange?: number;
};

export type SellerAnalyticsPayload = {
  stats?: SellerAnalyticsStats;
  period?: {
    orders?: number;
    revenue?: number;
  };
  charts?: {
    revenueByDay?: Array<{ date?: string; revenue?: number }>;
    ordersByDay?: Array<{ date?: string; orders?: number }>;
    topProducts?: Array<{ name?: string; revenue?: number; orders?: number; image?: string }>;
    ordersByStatus?: Array<{ status?: string; count?: number }>;
    revenueByPaymentMethod?: Array<{ method?: string; revenue?: number }>;
  };
  shop?: {
    _id?: string;
    shopName?: string;
    shopSlug?: string;
  };
};

function readId(o: Record<string, unknown>): string | undefined {
  if (typeof o._id === 'string' && o._id.trim()) return o._id.trim();
  if (typeof o.id === 'string' && o.id.trim()) return o.id.trim();
  return undefined;
}

/** POST /api/products bodies vary (`data`, nested `product`, `id` vs `_id`). */
function extractCreatedProductId(body: unknown): string | undefined {
  if (body == null || typeof body !== 'object') return undefined;
  const root = body as Record<string, unknown>;
  let id = readId(root);
  if (id) return id;
  const data = root.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    id = readId(d);
    if (id) return id;
    const product = d.product;
    if (product && typeof product === 'object') {
      id = readId(product as Record<string, unknown>);
      if (id) return id;
    }
  }
  return undefined;
}

export async function createProduct(
  payload: CreateProductPayload,
  accessToken?: string,
): Promise<{ _id: string }> {
  const res = await api.post('/api/products', payload, authConfig(accessToken));
  const id = extractCreatedProductId(res.data);
  if (!id) throw new Error('Product create failed — unexpected server response.');
  return { _id: id };
}

export async function getSellerAnalytics(
  period: SellerAnalyticsPeriod,
  accessToken?: string,
): Promise<SellerAnalyticsPayload> {
  const res = await api.get('/api/seller/analytics', {
    ...(authConfig(accessToken) ?? {}),
    params: { period },
  });
  const data = unwrap<SellerAnalyticsPayload>(res.data);
  return data ?? {};
}

export async function getShopAnalytics(
  shopId: string,
  period: SellerAnalyticsPeriod,
  accessToken?: string,
): Promise<SellerAnalyticsPayload> {
  const res = await api.get(`/api/shops/${encodeURIComponent(shopId)}/analytics`, {
    ...(authConfig(accessToken) ?? {}),
    params: { period },
  });
  const data = unwrap<SellerAnalyticsPayload>(res.data);
  return data ?? {};
}

export async function createSellerCategory(
  body: { name: string; parent?: string },
  accessToken?: string,
): Promise<SellerCategory> {
  const res = await api.post('/api/seller/categories', body, authConfig(accessToken));
  const data = unwrap<Record<string, unknown>>(res.data);
  const parsed = normalizeCategory(data);
  if (!parsed) throw new Error('Category create failed');
  return parsed;
}

export type SellerDashboardPayload = {
  revenue?: number;
  orders?: number;
  products?: number;
  pendingOrders?: number;
  [k: string]: unknown;
};

export async function getSellerDashboard(accessToken?: string): Promise<SellerDashboardPayload> {
  const res = await api.get('/api/seller/dashboard', authConfig(accessToken));
  return (unwrap<SellerDashboardPayload>(res.data) ?? {}) as SellerDashboardPayload;
}
