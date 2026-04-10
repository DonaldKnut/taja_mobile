import type { FeedProduct } from '@api/marketplaceTypes';

/** Single price or range string in ₦ (feed / mobile display). */
export function formatFeedProductPrice(product: FeedProduct): string {
  const base = typeof product.price === 'number' && !Number.isNaN(product.price) ? product.price : 0;
  const prices: number[] = [];

  if (base > 0) prices.push(base);

  if (Array.isArray(product.variants)) {
    for (const v of product.variants) {
      if (v && typeof v === 'object' && v.active === false) continue;
      const vp = v && typeof v === 'object' && typeof v.price === 'number' ? v.price : null;
      if (vp != null && !Number.isNaN(vp) && vp > 0) prices.push(vp);
    }
  }

  if (prices.length === 0) return '—';

  const fmt = (n: number) => `₦${Math.round(n).toLocaleString()}`;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return fmt(min);
  if (productHasVariants(product)) return `From ${fmt(min)} - ${fmt(max)}`;
  return `${fmt(min)} - ${fmt(max)}`;
}

export function productHasVariants(product: FeedProduct): boolean {
  return Array.isArray(product.variants) && product.variants.length > 0;
}
