import type { FeedProduct, MarketplaceProductVariant } from '@api/marketplaceTypes';
import { resolveMediaUrl } from '@lib/mediaUrl';

export type ProductChoice = {
  key: string;
  label: string;
  price: number;
  stock: number;
  image?: string;
  variantId?: string;
  variantName?: string;
};

export type CartPayload = {
  _id: string;
  title: string;
  price: number;
  images?: string[];
  quantity: number;
  seller?: string;
  shopSlug?: string;
  moq: number;
  stock: number;
  variantId?: string;
  variantName?: string;
};

function effectiveBasePrice(product: FeedProduct): number {
  return typeof product.price === 'number' && !Number.isNaN(product.price) ? product.price : 0;
}

function baseStock(product: FeedProduct): number {
  return product.inventory?.quantity ?? product.stock ?? 0;
}

function normalizeVariant(
  product: FeedProduct,
  variant: MarketplaceProductVariant,
  index: number,
): ProductChoice {
  const basePrice = effectiveBasePrice(product);
  return {
    key: variant._id || `variant-${index}`,
    label: variant.name?.trim() || 'Option',
    price: typeof variant.price === 'number' && !Number.isNaN(variant.price) ? variant.price : basePrice,
    stock: variant.stock ?? baseStock(product),
    image: resolveMediaUrl(variant.image) || resolveMediaUrl(product.images?.[0]),
    variantId: variant._id,
    variantName: variant.name?.trim() || undefined,
  };
}

export function buildProductChoices(product: FeedProduct): ProductChoice[] {
  const basePrice = effectiveBasePrice(product);
  const standard: ProductChoice = {
    key: 'standard',
    label: 'Standard',
    price: basePrice,
    stock: baseStock(product),
    image: resolveMediaUrl(product.images?.[0]),
  };

  const activeVariants = (product.variants ?? []).filter((v) => v && v.active !== false);
  if (activeVariants.length === 0) return [standard];
  return [standard, ...activeVariants.map((v, i) => normalizeVariant(product, v, i))];
}

export function hasActiveVariants(product: FeedProduct): boolean {
  return (product.variants ?? []).some((v) => v && v.active !== false);
}

export function buildCartPayload(product: FeedProduct, selected: ProductChoice): CartPayload {
  const sellerId =
    typeof product.seller === 'string'
      ? product.seller
      : typeof product.seller?._id === 'string'
        ? product.seller._id
        : undefined;
  const productId = product._id || product.id || product.slug || '';

  return {
    _id: productId,
    title: product.title,
    price: selected.price,
    images: selected.image
      ? [selected.image, ...((product.images ?? []).map((img) => resolveMediaUrl(img)).filter(Boolean) as string[])]
      : ((product.images ?? []).map((img) => resolveMediaUrl(img)).filter(Boolean) as string[]),
    quantity: 1,
    seller: sellerId,
    shopSlug: product.shop?.shopSlug || product.shopSlug,
    moq: product.inventory?.moq ?? product.moq ?? 1,
    stock: selected.stock > 0 ? selected.stock : 0,
    variantId: selected.variantId,
    variantName: selected.variantName,
  };
}
