import { api, buildAuthHeaders } from './client';
import type { MarketplaceFeedData } from './marketplaceTypes';

export type MarketplaceFeedQuery = {
  category?: string;
  search?: string;
  shop?: string;
  seller?: string;
  minPrice?: number;
  maxPrice?: number;
  verifiedOnly?: boolean;
  limit?: number;
  includeMine?: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

function parseFeedPayload(body: unknown): MarketplaceFeedData {
  if (!body || typeof body !== 'object') {
    return { products: [] };
  }
  const root = body as Record<string, unknown>;
  const data = (root.data ?? root) as Record<string, unknown>;
  const products = Array.isArray(data.products) ? data.products : [];
  const categories = Array.isArray(data.categories) ? (data.categories as string[]) : undefined;
  const recommendedShops = Array.isArray(data.recommendedShops)
    ? (data.recommendedShops as MarketplaceFeedData['recommendedShops'])
    : undefined;

  return {
    products: products as MarketplaceFeedData['products'],
    categories,
    recommendedShops,
    savedFilters: data.savedFilters,
    personalizedHeadline:
      typeof data.personalizedHeadline === 'string' ? data.personalizedHeadline : undefined,
    experimentVariant:
      typeof data.experimentVariant === 'string' ? data.experimentVariant : undefined,
  };
}

/**
 * Primary marketplace discovery — same contract as web `useMarketplaceFeed`.
 * Sends Bearer token when provided (e.g. `includeMine` for sellers).
 */
export async function fetchMarketplaceFeed(
  query: MarketplaceFeedQuery,
  accessToken?: string,
): Promise<MarketplaceFeedData> {
  const sp = new URLSearchParams();
  if (query.category) sp.set('category', query.category);
  if (query.search) sp.set('search', query.search);
  if (query.shop) sp.set('shop', query.shop);
  if (query.seller) sp.set('seller', query.seller);
  if (query.minPrice != null) sp.set('minPrice', String(query.minPrice));
  if (query.maxPrice != null) sp.set('maxPrice', String(query.maxPrice));
  if (query.verifiedOnly) sp.set('verifiedOnly', 'true');
  if (query.limit != null) sp.set('limit', String(query.limit));
  if (query.includeMine) sp.set('includeMine', 'true');

  const q = sp.toString();
  const url = q ? `/api/marketplace/feed?${q}` : '/api/marketplace/feed';

  const headers =
    accessToken != null && accessToken !== '' ? buildAuthHeaders(accessToken) : undefined;

  const res = await api.get<ApiEnvelope<unknown>>(url, headers ? { headers } : undefined);
  const body = res.data;
  if (body && typeof body === 'object' && body.success === false && !body.data) {
    const msg = typeof body.message === 'string' ? body.message : 'Marketplace feed failed';
    throw new Error(msg);
  }
  return parseFeedPayload(body);
}
