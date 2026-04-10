import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FeedProduct, MarketplaceRecommendedShop } from '@api/marketplaceTypes';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { MarketplaceProductCard } from './MarketplaceProductCard';
import type { CartPayload } from '@lib/marketplaceCard';
import { font, lh, track } from '@theme/typography';

const FOREST = '#1B3022';
const MINT = '#76B976';
const MINT_SOFT = '#c8e6c9';

const FALLBACK_CATEGORIES = ['Fashion', 'Electronics', 'Food', 'Home', 'Beauty'];

type Props = {
  cardWidth: number;
  gap: number;
  /** From API or merged with “All”. */
  categoryNames: string[];
  activeCategory: string;
  onSelectCategory: (name: string) => void;
  products: FeedProduct[];
  recommendedShops?: MarketplaceRecommendedShop[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  favorites: Record<string, boolean>;
  onToggleFavorite: (id: string) => void;
  onProductPress: (product: FeedProduct) => void;
  onAddToCart?: (payload: CartPayload, product: FeedProduct) => void;
  onMessageSeller?: (product: FeedProduct) => void;
  onPressSeller?: (product: FeedProduct) => void;
  activeShopKey?: string;
  onSelectShop?: (shopKey?: string) => void;
  onRetry?: () => void;
};

export function MarketplaceFeedSection({
  cardWidth,
  gap,
  categoryNames,
  activeCategory,
  onSelectCategory,
  products,
  recommendedShops,
  isLoading,
  isError,
  errorMessage,
  favorites,
  onToggleFavorite,
  onProductPress,
  onAddToCart,
  onMessageSeller,
  onPressSeller,
  activeShopKey,
  onSelectShop,
  onRetry,
}: Props) {
  const chips = categoryNames.length > 0 ? categoryNames : ['All', ...FALLBACK_CATEGORIES];

  return (
    <>
      {recommendedShops && recommendedShops.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Shops for you</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shopScroll}
          >
            <Pressable
              style={[styles.shopChip, !activeShopKey && styles.shopChipActive]}
              onPress={() => onSelectShop?.(undefined)}
            >
              <View style={styles.shopAvatar}>
                <Ionicons name="apps-outline" size={18} color={FOREST} />
              </View>
              <Text style={styles.shopName} numberOfLines={1}>
                All shops
              </Text>
            </Pressable>
            {recommendedShops.map((s) => {
              const logo = resolveMediaUrl(s.logo);
              const key = s.shopSlug || s._id;
              const active = Boolean(activeShopKey && key && activeShopKey === key);
              return (
                <Pressable
                  key={s._id ?? s.shopSlug ?? s.shopName}
                  style={[styles.shopChip, active && styles.shopChipActive]}
                  onPress={() => onSelectShop?.(key)}
                >
                  <View style={styles.shopAvatar}>
                    {logo ? (
                      <Image source={{ uri: logo }} style={styles.shopLogo} resizeMode="cover" />
                    ) : (
                      <Ionicons name="storefront-outline" size={20} color={FOREST} />
                    )}
                  </View>
                  <Text style={styles.shopName} numberOfLines={1}>
                    {s.shopName ?? 'Shop'}
                  </Text>
                  {s.isVerified ? (
                    <Ionicons name="checkmark-circle" size={14} color={MINT} style={styles.shopVerified} />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <Text style={styles.sectionTitle}>Categories</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catScroll}
      >
        {chips.map((c) => {
          const active = c === activeCategory;
          return (
            <Pressable
              key={c}
              style={[styles.catChip, active && styles.catChipActive]}
              onPress={() => onSelectCategory(c)}
            >
              <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{c}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.sectionTitle, { marginTop: 8 }]}>For you</Text>

      {isError ? (
        <View style={styles.banner}>
          <Ionicons name="cloud-offline-outline" size={22} color="#92400e" />
          <View style={styles.bannerTextWrap}>
            <Text style={styles.bannerTitle}>Couldn&apos;t load products</Text>
            <Text style={styles.bannerSub}>{errorMessage ?? 'Check your connection and try again.'}</Text>
          </View>
          {onRetry ? (
            <Pressable style={styles.retryBtn} onPress={onRetry}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {isLoading && products.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={FOREST} />
          <Text style={styles.loadingText}>Loading marketplace…</Text>
        </View>
      ) : null}

      {!isLoading && !isError && products.length === 0 ? (
        <Text style={styles.empty}>No products match your filters yet.</Text>
      ) : null}

      <View style={[styles.grid, { gap }]}>
        {products.map((p) => {
          const id = p._id || p.id || p.slug || '';
          return (
            <MarketplaceProductCard
              key={id}
              product={p}
              width={cardWidth}
              favorite={Boolean(id && favorites[id])}
              onToggleFavorite={onToggleFavorite}
              onPress={onProductPress}
              onAddToCart={onAddToCart}
              onMessageSeller={onMessageSeller}
              onPressSeller={onPressSeller}
            />
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: font.emphasis,
    fontSize: 18,
    letterSpacing: track.title,
    color: '#1f2937',
    marginBottom: 12,
  },
  shopScroll: {
    gap: 10,
    paddingBottom: 16,
  },
  shopChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    maxWidth: 200,
  },
  shopChipActive: {
    borderColor: MINT,
    backgroundColor: '#ecfdf5',
  },
  shopAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: MINT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shopLogo: { width: 36, height: 36 },
  shopName: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.ui,
    color: '#111827',
    flex: 1,
    minWidth: 0,
  },
  shopVerified: { marginLeft: -4 },
  catScroll: {
    gap: 10,
    paddingBottom: 16,
  },
  catChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  catChipActive: {
    backgroundColor: MINT_SOFT,
    borderColor: MINT,
  },
  catChipText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: '#4b5563',
  },
  catChipTextActive: {
    color: FOREST,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  bannerTextWrap: { flex: 1, minWidth: 0 },
  bannerTitle: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: '#92400e',
  },
  bannerSub: {
    fontFamily: font.body,
    fontSize: 12,
    letterSpacing: track.body,
    color: '#a16207',
    marginTop: 2,
  },
  retryBtn: {
    backgroundColor: FOREST,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  retryText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.ui,
    color: '#ffffff',
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    marginBottom: 8,
  },
  loadingText: {
    fontFamily: font.body,
    fontSize: 14,
    color: '#6b7280',
    marginTop: 10,
  },
  empty: {
    fontFamily: font.body,
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
    textAlign: 'center',
  },
});
