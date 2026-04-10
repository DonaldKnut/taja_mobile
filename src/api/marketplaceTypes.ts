/** Normalized shapes from `GET /api/marketplace/feed` (see web marketplace docs). */

export type MarketplaceProductVariant = {
  _id?: string;
  name?: string;
  price?: number;
  stock?: number;
  image?: string;
  active?: boolean;
};

export type MarketplaceFeedSeller = {
  _id?: string;
  fullName?: string;
  avatar?: string;
};

export type MarketplaceRecommendedShop = {
  _id?: string;
  shopName?: string;
  shopSlug?: string;
  logo?: string;
  banner?: string;
  isVerified?: boolean;
  averageRating?: number;
};

export type FeedProduct = {
  _id: string;
  id?: string;
  slug?: string;
  title: string;
  price?: number;
  maxPrice?: number;
  compareAtPrice?: number;
  images?: string[];
  category?: string | { name?: string };
  variants?: MarketplaceProductVariant[];
  inventory?: { quantity?: number; moq?: number };
  stock?: number;
  moq?: number;
  seller?: string | MarketplaceFeedSeller;
  shop?: {
    _id?: string;
    shopName?: string;
    shopSlug?: string;
    logo?: string;
    isVerified?: boolean;
    averageRating?: number;
  };
  shopSlug?: string;
  averageRating?: number;
  reviewCount?: number;
  likes?: number;
  createdAt?: string;
};

export type MarketplaceFeedData = {
  products: FeedProduct[];
  categories?: string[];
  recommendedShops?: MarketplaceRecommendedShop[];
  savedFilters?: unknown;
  personalizedHeadline?: string;
  experimentVariant?: string;
};
