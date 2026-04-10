import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchMarketplaceFeed, type MarketplaceFeedQuery } from '@api/marketplace';
import { useAuth } from '@store/AuthContext';

export type UseMarketplaceFeedArgs = {
  /** Category name or slug; omit or `undefined` when “All”. */
  category?: string;
  search?: string;
  shop?: string;
  seller?: string;
  minPrice?: number;
  maxPrice?: number;
  verifiedOnly?: boolean;
  limit?: number;
  enabled?: boolean;
};

export function useMarketplaceFeed({
  category,
  search,
  shop,
  seller,
  minPrice,
  maxPrice,
  verifiedOnly,
  limit = 50,
  enabled = true,
}: UseMarketplaceFeedArgs) {
  const { tokens, user } = useAuth();

  const includeMine = user?.role === 'seller' || user?.role === 'admin';

  const query: MarketplaceFeedQuery = useMemo(
    () => ({
      category: category?.trim() || undefined,
      search: search?.trim() || undefined,
      shop: shop?.trim() || undefined,
      seller: seller?.trim() || undefined,
      minPrice,
      maxPrice,
      verifiedOnly,
      limit,
      includeMine,
    }),
    [category, search, shop, seller, minPrice, maxPrice, verifiedOnly, limit, includeMine],
  );

  return useQuery({
    queryKey: [
      'marketplaceFeed',
      query.category ?? '',
      query.search ?? '',
      query.shop ?? '',
      query.seller ?? '',
      query.minPrice ?? '',
      query.maxPrice ?? '',
      query.verifiedOnly ?? false,
      query.limit,
      query.includeMine,
      tokens?.accessToken ? 'auth' : 'anon',
    ],
    queryFn: () => fetchMarketplaceFeed(query, tokens?.accessToken),
    enabled,
    staleTime: 60 * 1000,
  });
}
