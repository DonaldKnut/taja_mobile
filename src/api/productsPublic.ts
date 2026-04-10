import { api, buildAuthHeaders } from './client';

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

/** `GET /api/products/slug/[slug]` — active product for PDP. */
export async function fetchProductBySlug(slug: string, accessToken?: string): Promise<unknown> {
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  const res = await api.get<ApiEnvelope<unknown>>(
    `/api/products/slug/${encodeURIComponent(slug)}`,
    headers ? { headers } : undefined,
  );
  const body = res.data;
  if (!body?.data) {
    const msg = typeof body?.message === 'string' ? body.message : 'Product not found';
    throw new Error(msg);
  }
  return body.data;
}

/** `GET /api/products/[productId]` — by Mongo id or slug-like segment. */
export async function fetchProductById(productId: string, accessToken?: string): Promise<unknown> {
  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;
  const res = await api.get<ApiEnvelope<unknown>>(
    `/api/products/${encodeURIComponent(productId)}`,
    headers ? { headers } : undefined,
  );
  const body = res.data;
  if (!body?.data) {
    const msg = typeof body?.message === 'string' ? body.message : 'Product not found';
    throw new Error(msg);
  }
  return body.data;
}
