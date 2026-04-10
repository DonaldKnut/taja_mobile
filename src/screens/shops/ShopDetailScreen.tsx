import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { MainStackParamList } from '@navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import {
  followShop,
  getShopById,
  getShopBySlug,
  getShopFollowStatus,
  unfollowShop,
} from '@api/shops';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';

export function ShopDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const route = useRoute<RouteProp<MainStackParamList, 'ShopDetail'>>();
  const { tokens } = useAuth();
  const { showToast } = useToast();

  const shopSlug = route.params?.shopSlug;
  const shopId = route.params?.shopId;
  const fallbackShopName = route.params?.shopName;

  const shopQ = useQuery({
    queryKey: ['shopDetailScreen', shopSlug ?? '', shopId ?? '', tokens?.accessToken],
    queryFn: async () => {
      if (shopSlug) return getShopBySlug(shopSlug, tokens?.accessToken);
      if (shopId) return getShopById(shopId, tokens?.accessToken);
      throw new Error('Shop not found');
    },
    enabled: Boolean(shopSlug || shopId),
  });

  const resolvedShopId = shopQ.data?._id || shopId;
  const followStatusQ = useQuery({
    queryKey: ['shopFollowStatusDetail', resolvedShopId, tokens?.accessToken],
    queryFn: () => getShopFollowStatus(resolvedShopId as string, tokens?.accessToken),
    enabled: Boolean(resolvedShopId),
  });

  const followMut = useMutation({
    mutationFn: async (nextFollow: boolean) => {
      if (!resolvedShopId) throw new Error('Shop not found');
      if (nextFollow) return followShop(resolvedShopId, tokens?.accessToken);
      return unfollowShop(resolvedShopId, tokens?.accessToken);
    },
    onSuccess: (_, nextFollow) => {
      followStatusQ.refetch().catch(() => null);
      shopQ.refetch().catch(() => null);
      showToast(nextFollow ? 'Now following this shop' : 'Unfollowed this shop', 'success');
    },
    onError: () => showToast('Could not update follow status', 'error'),
  });

  const socialRows = useMemo(() => {
    const links = shopQ.data?.socialLinks ?? {};
    const keys = ['website', 'instagram', 'whatsapp', 'twitter', 'facebook', 'youtube', 'linkedin', 'tiktok'];
    return keys
      .map((key) => ({ key, value: typeof links[key] === 'string' ? links[key] : '' }))
      .filter((r) => r.value.trim().length > 0);
  }, [shopQ.data?.socialLinks]);

  const openExternal = async (url: string) => {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const ok = await Linking.canOpenURL(normalized);
    if (ok) await Linking.openURL(normalized);
  };

  const onShare = async () => {
    const slug = shopQ.data?.shopSlug || shopSlug;
    if (!slug) return;
    const url = `https://tajaapp.shop/shop/${slug}`;
    await Share.share({ message: `${shopQ.data?.shopName || 'Shop'} - ${url}`, url });
    showToast('Shop link shared', 'success');
  };

  const isFollowing = Boolean(followStatusQ.data);
  const coverUri = resolveMediaUrl((shopQ.data as { banner?: string } | undefined)?.banner);
  const logoUri = resolveMediaUrl(shopQ.data?.logo);
  const ownerAvatar = resolveMediaUrl(shopQ.data?.owner?.avatar);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4 }]}>
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={FOREST} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {shopQ.data?.shopName || fallbackShopName || 'Seller profile'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {shopQ.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={FOREST} />
        </View>
      ) : null}

      {!shopQ.isLoading && shopQ.isError ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={34} color="#b91c1c" />
          <Text style={styles.errText}>Could not load this seller profile.</Text>
        </View>
      ) : null}

      {shopQ.data ? (
        <FlatList
          data={shopQ.data.products ?? []}
          keyExtractor={(item, idx) => item._id || item.slug || `${idx}`}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          ListHeaderComponent={
            <View>
              <View style={styles.coverWrap}>
                {coverUri ? (
                  <Image source={{ uri: coverUri }} style={styles.coverImg} />
                ) : (
                  <View style={[styles.coverImg, styles.coverFallback]} />
                )}
                <View style={styles.logoWrap}>
                  {logoUri ? (
                    <Image source={{ uri: logoUri }} style={styles.logoImg} />
                  ) : (
                    <Ionicons name="storefront-outline" size={28} color={FOREST} />
                  )}
                </View>
              </View>

              <View style={styles.identity}>
                <Text style={styles.shopName}>{shopQ.data.shopName || fallbackShopName || 'Shop'}</Text>
                <Text style={styles.shopMeta}>
                  {shopQ.data.isVerified ? 'Verified shop' : 'Seller'} · {(shopQ.data.stats?.followerCount ?? 0).toLocaleString()} followers
                </Text>
                <Text style={styles.shopMeta}>
                  {(shopQ.data.stats?.totalProducts ?? 0)} products · Rating {Number(shopQ.data.stats?.averageRating ?? 0).toFixed(1)}
                </Text>
              </View>

              <View style={styles.actions}>
                <Pressable
                  style={[styles.followBtn, isFollowing && styles.followingBtn]}
                  onPress={() => void followMut.mutate(!isFollowing)}
                  disabled={followMut.isPending}
                >
                  <Text style={styles.followText}>{followMut.isPending ? 'Updating...' : isFollowing ? 'Following' : 'Follow'}</Text>
                </Pressable>
                <Pressable style={styles.shareBtn} onPress={() => void onShare()}>
                  <Ionicons name="share-social-outline" size={14} color={FOREST} />
                  <Text style={styles.shareText}>Share</Text>
                </Pressable>
              </View>

              <View style={styles.ownerCard}>
                <View style={styles.ownerAvatar}>
                  {ownerAvatar ? <Image source={{ uri: ownerAvatar }} style={styles.ownerAvatarImg} /> : <Ionicons name="person" size={20} color="#6b7280" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ownerLabel}>Seller</Text>
                  <Text style={styles.ownerName}>{shopQ.data.owner?.fullName || 'Shop owner'}</Text>
                </View>
              </View>

              {socialRows.length > 0 ? (
                <View style={styles.linksBox}>
                  <Text style={styles.sectionTitle}>Links</Text>
                  {socialRows.map((row) => (
                    <Pressable key={row.key} style={styles.linkRow} onPress={() => void openExternal(row.value)}>
                      <Text style={styles.linkKey}>{row.key[0].toUpperCase() + row.key.slice(1)}</Text>
                      <Text style={styles.linkVal} numberOfLines={1}>
                        {row.value}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>Products</Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.productRow}
              onPress={() => navigation.navigate('ProductDetail', { slug: item.slug, productId: item._id })}
            >
              <View style={styles.thumb}>
                {resolveMediaUrl(item.images?.[0]) ? (
                  <Image source={{ uri: resolveMediaUrl(item.images?.[0]) as string }} style={styles.thumbImg} />
                ) : null}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.productTitle} numberOfLines={1}>{item.title || 'Product'}</Text>
                <Text style={styles.productPrice}>
                  {typeof item.price === 'number' ? `₦${Math.round(item.price).toLocaleString()}` : '—'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#6b7280" />
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No products listed yet.</Text>}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    marginHorizontal: 10,
    textAlign: 'center',
    fontFamily: font.emphasis,
    fontSize: 16,
    color: '#111827',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  errText: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
  },
  coverWrap: { marginHorizontal: 14, borderRadius: 18, overflow: 'hidden', position: 'relative' },
  coverImg: { width: '100%', height: 150, backgroundColor: '#e5e7eb' },
  coverFallback: { backgroundColor: '#dcfce7' },
  logoWrap: {
    position: 'absolute',
    left: 12,
    bottom: 10,
    width: 62,
    height: 62,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: { width: 62, height: 62 },
  identity: { marginTop: 10, paddingHorizontal: 14 },
  shopName: { fontFamily: font.display, fontSize: 24, color: '#111827', letterSpacing: track.display },
  shopMeta: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: '#4b5563' },
  actions: { marginTop: 10, flexDirection: 'row', gap: 10, paddingHorizontal: 14 },
  followBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: '#14532d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingBtn: { backgroundColor: '#1f2937' },
  followText: { fontFamily: font.emphasis, fontSize: 13, color: '#ffffff', letterSpacing: track.ui },
  shareBtn: {
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shareText: { fontFamily: font.body, fontSize: 12, color: '#374151' },
  ownerCard: {
    marginTop: 12,
    marginHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ownerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerAvatarImg: { width: 40, height: 40, borderRadius: 20 },
  ownerLabel: { fontFamily: font.body, fontSize: 11, color: '#6b7280' },
  ownerName: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  linksBox: {
    marginTop: 12,
    marginHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 10,
    gap: 8,
  },
  sectionTitle: {
    marginTop: 14,
    marginHorizontal: 14,
    marginBottom: 6,
    fontFamily: font.emphasis,
    fontSize: 15,
    color: '#111827',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: '#f9fafb',
  },
  linkKey: { fontFamily: font.emphasis, fontSize: 12, color: '#111827' },
  linkVal: { marginLeft: 8, flex: 1, textAlign: 'right', fontFamily: font.body, fontSize: 12, color: '#4b5563' },
  productRow: {
    marginHorizontal: 14,
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: { width: 54, height: 54, borderRadius: 12, overflow: 'hidden', backgroundColor: '#e5e7eb' },
  thumbImg: { width: 54, height: 54 },
  productTitle: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  productPrice: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: '#374151', lineHeight: lh(12, 1.2) },
  empty: { marginTop: 8, textAlign: 'center', fontFamily: font.body, fontSize: 13, color: '#6b7280' },
});
