import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { useMarketplaceFeed } from '@hooks/useMarketplaceFeed';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import {
  followShop,
  getShopBySlug,
  getShopFollowStatus,
  getShops,
  unfollowShop,
  type ShopListItem,
} from '@api/shops';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';
const MINT_SOFT = '#c8e6c9';

export function ShopsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const showStackBack = navigation.canGoBack();
  const { tokens } = useAuth();
  const { showToast } = useToast();
  const bottomPad = 92 + insets.bottom;
  const [mode, setMode] = useState<'products' | 'shops'>('products');
  const [search, setSearch] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [dealTab, setDealTab] = useState<'All' | 'Promo' | 'Best Deals'>('All');
  const [activeShopSlug, setActiveShopSlug] = useState<string | undefined>(undefined);
  const [activeShopId, setActiveShopId] = useState<string | undefined>(undefined);
  const [followerBump, setFollowerBump] = useState(0);

  const {
    data: feedData,
    isLoading: feedLoading,
    isError: feedError,
    refetch: refetchFeed,
  } = useMarketplaceFeed({
    search,
    verifiedOnly,
    limit: 80,
    enabled: mode === 'products',
  });

  const shopsQ = useInfiniteQuery({
    queryKey: ['shopsDirectory', search, verifiedOnly, tokens?.accessToken],
    queryFn: ({ pageParam }) =>
      getShops({
        page: pageParam as number,
        limit: 20,
        search,
        verified: verifiedOnly || undefined,
        accessToken: tokens?.accessToken,
      }),
    getNextPageParam: (lastPage) => {
      const p = lastPage.pagination;
      return p.page < p.pages ? p.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: mode === 'shops',
  });

  const detailQ = useQuery({
    queryKey: ['shopDetail', activeShopSlug, tokens?.accessToken],
    queryFn: () => getShopBySlug(activeShopSlug as string, tokens?.accessToken),
    enabled: Boolean(activeShopSlug),
  });

  const followStatusQ = useQuery({
    queryKey: ['shopFollowStatus', activeShopId, tokens?.accessToken],
    queryFn: () => getShopFollowStatus(activeShopId as string, tokens?.accessToken),
    enabled: Boolean(activeShopId && tokens?.accessToken),
  });

  const followMut = useMutation({
    mutationFn: async (nextFollow: boolean) => {
      if (!activeShopId) throw new Error('Missing shop id');
      if (nextFollow) return followShop(activeShopId, tokens?.accessToken);
      return unfollowShop(activeShopId, tokens?.accessToken);
    },
    onMutate: async (nextFollow) => {
      setFollowerBump((prev) => prev + (nextFollow ? 1 : -1));
    },
    onSuccess: (_, nextFollow) => {
      showToast(nextFollow ? 'Shop followed' : 'Shop unfollowed', 'success');
    },
    onError: () => {
      setFollowerBump(0);
      showToast('Could not update follow status', 'error');
    },
  });

  const feedProducts = useMemo(() => {
    const list = feedData?.products ?? [];
    if (dealTab === 'Promo') return list.filter((p) => Number((p as { compareAtPrice?: number }).compareAtPrice ?? 0) > Number(p.price ?? 0));
    if (dealTab === 'Best Deals') return list.filter((p) => Number(p.averageRating ?? 0) >= 4);
    return list;
  }, [feedData?.products, dealTab]);

  const featuredShops = useMemo(() => feedData?.recommendedShops ?? [], [feedData?.recommendedShops]);
  const shops = useMemo(() => (shopsQ.data?.pages ?? []).flatMap((p) => p.shops), [shopsQ.data?.pages]);
  const activeShop = detailQ.data;
  const isFollowing = Boolean(followStatusQ.data);

  const followersCount =
    Math.max(0, Number(activeShop?.stats?.followerCount ?? 0) + followerBump);

  const shareShop = async () => {
    if (!activeShop?.shopSlug) return;
    const url = `https://tajaapp.shop/shop/${activeShop.shopSlug}`;
    await Share.share({ message: `${activeShop.shopName ?? 'Shop'} - ${url}`, url });
    showToast('Shop link shared', 'success');
  };

  const openWebsite = async (url?: string) => {
    if (!url) return;
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const supported = await Linking.canOpenURL(normalized);
    if (supported) await Linking.openURL(normalized);
  };

  const openWhatsAppShare = async () => {
    if (!activeShop?.shopSlug) return;
    const url = `https://tajaapp.shop/shop/${activeShop.shopSlug}`;
    const text = encodeURIComponent(`Check out ${activeShop.shopName ?? 'this shop'} on Taja: ${url}`);
    await Linking.openURL(`https://wa.me/?text=${text}`);
    showToast('Opening WhatsApp share', 'info');
  };

  const socialRows = useMemo(() => {
    const links = activeShop?.socialLinks ?? {};
    const keys = ['website', 'instagram', 'whatsapp', 'twitter', 'facebook', 'youtube', 'linkedin', 'tiktok'];
    return keys
      .map((k) => ({ key: k, value: typeof links[k] === 'string' ? links[k] : '' }))
      .filter((x) => x.value.trim().length > 0);
  }, [activeShop?.socialLinks]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.scroll, { paddingTop: Math.max(insets.top, 16), paddingBottom: bottomPad }]}>
        {showStackBack ? (
          <Pressable
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [styles.stackBack, pressed && styles.pressed]}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={22} color={FOREST} />
            <Text style={styles.stackBackText}>Back</Text>
          </Pressable>
        ) : null}
        <Text style={styles.title}>Sellers Marketplace</Text>
        <Text style={styles.subtitle}>Discover products or browse shops.</Text>

        <View style={styles.modeRow}>
          <Pressable style={[styles.modeChip, mode === 'products' && styles.modeChipActive]} onPress={() => setMode('products')}>
            <Text style={[styles.modeChipText, mode === 'products' && styles.modeChipTextActive]}>Products</Text>
          </Pressable>
          <Pressable style={[styles.modeChip, mode === 'shops' && styles.modeChipActive]} onPress={() => setMode('shops')}>
            <Text style={[styles.modeChipText, mode === 'shops' && styles.modeChipTextActive]}>Shops</Text>
          </Pressable>
          <Pressable style={[styles.modeChip, verifiedOnly && styles.modeChipActive]} onPress={() => setVerifiedOnly((v) => !v)}>
            <Text style={[styles.modeChipText, verifiedOnly && styles.modeChipTextActive]}>Verified only</Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color="#6b7280" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={mode === 'products' ? 'Search product, seller, shop' : 'Search shops'}
            placeholderTextColor="#9ca3af"
            style={styles.searchInput}
          />
        </View>

        {mode === 'products' ? (
          <>
            <View style={styles.modeRow}>
              {(['All', 'Promo', 'Best Deals'] as const).map((tab) => (
                <Pressable key={tab} style={[styles.modeChip, dealTab === tab && styles.modeChipActive]} onPress={() => setDealTab(tab)}>
                  <Text style={[styles.modeChipText, dealTab === tab && styles.modeChipTextActive]}>{tab}</Text>
                </Pressable>
              ))}
            </View>
            {feedLoading ? <ActivityIndicator style={{ marginTop: 22 }} color={FOREST} /> : null}
            {!feedLoading && feedError ? (
              <View style={styles.card}>
                <Text style={styles.cardBody}>Could not load marketplace feed.</Text>
                <Pressable style={({ pressed }) => [styles.cta, pressed && styles.pressed]} onPress={() => void refetchFeed()}>
                  <Text style={styles.ctaText}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            <FlatList
              data={feedProducts}
              keyExtractor={(item) => item._id || item.id || item.slug || Math.random().toString(36)}
              contentContainerStyle={{ paddingBottom: 16, gap: 10 }}
              ListHeaderComponent={
                featuredShops.length > 0 ? (
                  <View style={styles.featuredWrap}>
                    <Text style={styles.sectionHead}>Featured shops</Text>
                    <FlatList
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={featuredShops}
                      keyExtractor={(shop) => shop._id || shop.shopSlug || shop.shopName || Math.random().toString(36)}
                      contentContainerStyle={{ gap: 10, paddingVertical: 8 }}
                      renderItem={({ item }) => (
                        <Pressable
                          style={styles.featuredCard}
                          onPress={() => {
                            setActiveShopSlug(item.shopSlug);
                            setActiveShopId(item._id);
                            setFollowerBump(0);
                          }}
                        >
                          <View style={styles.shopAvatar}>
                            {resolveMediaUrl(item.logo) ? (
                              <Image source={{ uri: resolveMediaUrl(item.logo) as string }} style={styles.shopLogo} />
                            ) : (
                              <Ionicons name="storefront-outline" size={20} color={FOREST} />
                            )}
                          </View>
                          <Text style={styles.shopName} numberOfLines={1}>{item.shopName ?? 'Shop'}</Text>
                          <Text style={styles.shopSub}>{item.isVerified ? 'Verified' : 'Seller'}</Text>
                        </Pressable>
                      )}
                    />
                  </View>
                ) : null
              }
              renderItem={({ item }) => (
                <Pressable
                  style={styles.productCard}
                  onPress={() =>
                    navigation.navigate('ProductDetail' as never, { slug: item.slug, productId: item._id } as never)
                  }
                >
                  <View style={styles.productThumb}>
                    {resolveMediaUrl(item.images?.[0]) ? (
                      <Image source={{ uri: resolveMediaUrl(item.images?.[0]) as string }} style={styles.productThumbImage} />
                    ) : null}
                  </View>
                  <View style={styles.productMeta}>
                    <Text style={styles.productTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.productPrice}>{typeof item.price === 'number' ? `₦${Math.round(item.price).toLocaleString()}` : '—'}</Text>
                    <Text style={styles.shopSub} numberOfLines={1}>{item.shop?.shopName ?? 'Shop'}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={FOREST} />
                </Pressable>
              )}
              ListEmptyComponent={!feedLoading ? <Text style={styles.empty}>No products match your filters.</Text> : null}
            />
          </>
        ) : (
          <FlatList
            data={shops}
            keyExtractor={(shop) => shop._id}
            contentContainerStyle={{ paddingBottom: 16, gap: 10 }}
            onEndReachedThreshold={0.2}
            onEndReached={() => {
              if (shopsQ.hasNextPage && !shopsQ.isFetchingNextPage) void shopsQ.fetchNextPage();
            }}
            renderItem={({ item }) => (
              <Pressable
                style={styles.shopCard}
                onPress={() => {
                  setActiveShopSlug(item.shopSlug);
                  setActiveShopId(item._id);
                  setFollowerBump(0);
                }}
              >
                <View style={styles.shopAvatar}>
                  {resolveMediaUrl(item.logo) ? (
                    <Image source={{ uri: resolveMediaUrl(item.logo) as string }} style={styles.shopLogo} />
                  ) : (
                    <Ionicons name="storefront-outline" size={20} color={FOREST} />
                  )}
                </View>
                <View style={styles.shopMeta}>
                  <Text style={styles.shopName} numberOfLines={1}>{item.shopName ?? 'Shop'}</Text>
                  <Text style={styles.shopSub} numberOfLines={2}>
                    {(item.stats?.totalProducts ?? 0)} products · {(item.stats?.followerCount ?? 0)} followers
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={FOREST} />
              </Pressable>
            )}
            ListEmptyComponent={!shopsQ.isLoading ? <Text style={styles.empty}>No shops found.</Text> : null}
            ListFooterComponent={shopsQ.isFetchingNextPage ? <ActivityIndicator style={{ marginTop: 10 }} /> : null}
          />
        )}
      </View>

      <Modal visible={Boolean(activeShopSlug)} transparent animationType="slide" onRequestClose={() => setActiveShopSlug(undefined)}>
        <View style={styles.detailBackdrop}>
          <View style={[styles.detailSheet, { paddingBottom: Math.max(18, insets.bottom + 8) }]}>
            <View style={styles.detailHeadRow}>
              <Text style={styles.storefrontTitle}>{activeShop?.shopName ?? 'Shop detail'}</Text>
              <Pressable onPress={() => setActiveShopSlug(undefined)} hitSlop={8}>
                <Ionicons name="close" size={22} color="#111827" />
              </Pressable>
            </View>
            {detailQ.isLoading ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
            {activeShop ? (
              <FlatList
                data={activeShop.products ?? []}
                keyExtractor={(p, i) => p._id || p.slug || `${i}`}
                contentContainerStyle={{ paddingBottom: 14 }}
                ListHeaderComponent={
                  <View style={{ gap: 8, marginBottom: 10 }}>
                    <Text style={styles.shopSub}>
                      {activeShop.isVerified ? 'Verified shop' : 'Seller'} · {followersCount.toLocaleString()} followers
                    </Text>
                    <View style={styles.actionRow}>
                      <Pressable
                        style={[styles.followBtn, isFollowing && styles.followingBtn]}
                        onPress={() => void followMut.mutate(!isFollowing)}
                        disabled={followMut.isPending}
                      >
                        <Text style={styles.followBtnText}>
                          {followMut.isPending ? 'Updating...' : isFollowing ? 'Following' : 'Follow'}
                        </Text>
                      </Pressable>
                      <Pressable style={styles.shareBtn} onPress={() => void shareShop()}>
                        <Ionicons name="share-social-outline" size={14} color={FOREST} />
                        <Text style={styles.shareBtnText}>Share</Text>
                      </Pressable>
                      <Pressable style={styles.shareBtn} onPress={() => void openWhatsAppShare()}>
                        <Ionicons name="logo-whatsapp" size={14} color="#166534" />
                        <Text style={styles.shareBtnText}>WhatsApp</Text>
                      </Pressable>
                    </View>
                    {socialRows.map((row) => (
                      <Pressable key={row.key} style={styles.socialRow} onPress={() => void openWebsite(row.value)}>
                        <Text style={styles.socialLabel}>{row.key[0].toUpperCase() + row.key.slice(1)}</Text>
                        <Text style={styles.socialValue} numberOfLines={1}>{row.value}</Text>
                      </Pressable>
                    ))}
                    <Text style={styles.sectionHead}>Products</Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.productRow}
                    onPress={() => navigation.navigate('ProductDetail' as never, { slug: item.slug, productId: item._id } as never)}
                  >
                    <View style={styles.productThumb}>
                      {resolveMediaUrl(item.images?.[0]) ? (
                        <Image source={{ uri: resolveMediaUrl(item.images?.[0]) as string }} style={styles.productThumbImage} />
                      ) : null}
                    </View>
                    <View style={styles.productMeta}>
                      <Text style={styles.productTitle} numberOfLines={1}>{item.title ?? 'Product'}</Text>
                      <Text style={styles.productPrice}>{typeof item.price === 'number' ? `₦${Math.round(item.price).toLocaleString()}` : '—'}</Text>
                    </View>
                  </Pressable>
                )}
                ListEmptyComponent={<Text style={styles.empty}>No products found for this shop yet.</Text>}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 20, flex: 1 },
  stackBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  stackBackText: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: FOREST,
  },
  title: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.2),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 14,
  },
  loadingBox: { paddingVertical: 40, alignItems: 'center' },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  modeChip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  modeChipActive: { backgroundColor: '#dcfce7', borderColor: '#86efac' },
  modeChipText: { fontFamily: font.body, fontSize: 12, color: '#374151' },
  modeChipTextActive: { fontFamily: font.emphasis, color: '#14532d' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontFamily: font.body,
    fontSize: 14,
    color: '#111827',
  },
  shopGrid: { gap: 10, marginBottom: 14 },
  shopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 10,
  },
  featuredWrap: { marginBottom: 10 },
  featuredCard: {
    width: 140,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 4,
  },
  shopCardActive: {
    borderColor: FOREST,
    backgroundColor: '#eef7ef',
  },
  shopAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: MINT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopLogo: {
    width: 44,
    height: 44,
  },
  shopMeta: {
    flex: 1,
    minWidth: 0,
  },
  shopName: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    letterSpacing: track.ui,
  },
  shopSub: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    marginTop: 1,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardMuted: {
    backgroundColor: MINT_SOFT,
    borderColor: 'rgba(27,48,34,0.12)',
  },
  storefrontCard: { marginTop: 6 },
  storefrontHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  storefrontTitle: {
    fontFamily: font.emphasis,
    fontSize: 17,
    color: '#111827',
    flex: 1,
    marginRight: 8,
  },
  closeShop: {
    fontFamily: font.emphasis,
    fontSize: 12,
    color: FOREST,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  productThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
  },
  productThumbImage: {
    width: 48,
    height: 48,
  },
  productMeta: {
    flex: 1,
    minWidth: 0,
  },
  productTitle: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#111827',
    letterSpacing: track.ui,
  },
  productPrice: {
    marginTop: 1,
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  sectionHead: {
    fontFamily: font.emphasis,
    fontSize: 15,
    color: '#111827',
    letterSpacing: track.ui,
  },
  empty: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 16,
  },
  detailBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'flex-end',
  },
  detailSheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  detailHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  followBtn: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14532d',
  },
  followingBtn: { backgroundColor: '#1f2937' },
  followBtnText: { fontFamily: font.emphasis, fontSize: 12, color: '#ffffff' },
  shareBtn: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  shareBtnText: { fontFamily: font.body, fontSize: 12, color: '#374151' },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    backgroundColor: '#f9fafb',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  socialLabel: { fontFamily: font.emphasis, fontSize: 12, color: '#111827' },
  socialValue: { flex: 1, marginLeft: 8, fontFamily: font.body, fontSize: 12, color: '#4b5563', textAlign: 'right' },
  cardBody: { fontFamily: font.body, fontSize: 14, lineHeight: lh(14), letterSpacing: track.body, color: '#4b5563', marginBottom: 16 },
  cta: {
    alignSelf: 'flex-start',
    backgroundColor: FOREST,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  ctaText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: '#ffffff',
  },
  pressed: { opacity: 0.9 },
});
