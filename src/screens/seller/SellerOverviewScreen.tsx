import React, { useCallback } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useQuery } from '@tanstack/react-query';
import { listSellerProducts } from '@api/seller';
import { getCart } from '@api/cart';
import { getNotifications } from '@api/notifications';
import { resolveMediaUrl } from '@lib/mediaUrl';
import type { MainStackParamList, SellerTabParamList } from '@navigation/types';
import { useAuth } from '@store/AuthContext';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';
const CARD = '#ffffff';

export function SellerOverviewScreen() {
  const insets = useSafeAreaInsets();
  const { user, tokens } = useAuth();
  const navigation = useNavigation<BottomTabNavigationProp<SellerTabParamList>>();
  const root = navigation.getParent<NativeStackNavigationProp<MainStackParamList>>();
  const productsQ = useQuery({
    queryKey: ['sellerProductsOverview', tokens?.accessToken],
    queryFn: () => listSellerProducts({ accessToken: tokens?.accessToken, page: 1, limit: 100 }),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 30000,
  });
  const cartQ = useQuery({
    queryKey: ['sellerHeaderCartCount', tokens?.accessToken],
    queryFn: () => getCart(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 12000,
  });
  const notificationsQ = useQuery({
    queryKey: ['sellerHeaderNotificationsCount', tokens?.accessToken],
    queryFn: () => getNotifications({ accessToken: tokens?.accessToken, unread: true, limit: 1 }),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 12000,
  });

  const goMarketplace = useCallback(() => {
    root?.navigate('Marketplace');
  }, [root]);

  const kyc = user?.kyc?.status;
  const showVerifyBanner = kyc && kyc !== 'approved';
  const productsCount = Math.max(0, productsQ.data?.length ?? 0);
  const cartCount = Math.max(0, (cartQ.data?.items ?? []).reduce((sum, i) => sum + Math.max(0, i.quantity || 0), 0));
  const unreadNotifications = Math.max(0, Number(notificationsQ.data?.unreadCount ?? 0));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Overview</Text>
            <Text style={styles.sub}>Seller dashboard — quick stats and actions.</Text>
          </View>
          <View style={styles.headerIcons}>
            <Pressable style={styles.iconBtn} onPress={() => root?.navigate('SellerNotifications')}>
              <Ionicons name="notifications-outline" size={20} color={FOREST} />
              {unreadNotifications > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadNotifications > 99 ? '99+' : unreadNotifications}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => root?.navigate('Cart')}>
              <Ionicons name="cart-outline" size={20} color={FOREST} />
              {cartCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 108 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {showVerifyBanner ? (
          <Pressable
            style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
            onPress={() => root?.navigate('KycSubmit')}
          >
            <Ionicons name="shield-checkmark-outline" size={22} color="#92400e" />
            <View style={styles.bannerText}>
              <Text style={styles.bannerTitle}>Verification</Text>
              <Text style={styles.bannerBody}>
                {kyc === 'pending'
                  ? 'Your documents are being reviewed.'
                  : 'Complete verification to unlock the full seller experience.'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#92400e" />
          </Pressable>
        ) : null}

        <View style={styles.kpiRow}>
          {[
            { label: 'Revenue', value: '—' },
            { label: 'Orders', value: '—' },
            { label: 'Products', value: String(productsCount) },
            { label: 'Views', value: '—' },
          ].map((kpi) => (
            <View key={kpi.label} style={styles.kpiCard}>
              <Text style={styles.kpiValue}>{kpi.value}</Text>
              <Text style={styles.kpiLabel}>{kpi.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Actions</Text>
        <View style={styles.grid}>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => navigation.navigate('Products')}
          >
            <Ionicons name="cube-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Products</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('ProductCreate')}
          >
            <Ionicons name="add-circle-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>New product</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => navigation.navigate('Analytics')}
          >
            <Ionicons name="bar-chart-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Analytics</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('ShopSetup')}
          >
            <Ionicons name="settings-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Shop setup</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={goMarketplace}
          >
            <Ionicons name="storefront-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Browse marketplace</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('SellerWallet')}
          >
            <Ionicons name="wallet-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Fund wallet</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('SellerShopProfile')}
          >
            <Ionicons name="create-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Edit shop profile</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('SellerReferrals')}
          >
            <Ionicons name="gift-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Referral program</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('SellerCategories')}
          >
            <Ionicons name="pricetags-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Categories</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={() => root?.navigate('SellerLogistics')}
          >
            <Ionicons name="car-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Logistics</Text>
          </Pressable>
        </View>

        <View style={styles.listHead}>
          <Text style={styles.sectionLabel}>Your products</Text>
          <Pressable onPress={() => navigation.navigate('Products')} hitSlop={8}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        {productsQ.isLoading ? (
          <ActivityIndicator style={{ marginTop: 8 }} color={FOREST} />
        ) : productsQ.isError ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Could not load your products right now.</Text>
          </View>
        ) : (productsQ.data?.length ?? 0) === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No products yet. Add your first product to get started.</Text>
          </View>
        ) : (
          <View style={styles.productsList}>
            {(productsQ.data ?? []).map((p) => {
              const image = resolveMediaUrl(p.images?.[0]) || p.images?.[0];
              const qty = Number(p.inventory?.quantity ?? p.inventory?.stock ?? 0);
              return (
                <Pressable
                  key={p._id}
                  style={({ pressed }) => [styles.productRow, pressed && styles.pressed]}
                  onPress={() => root?.navigate('ProductDetail', { productId: p._id })}
                >
                  {image ? (
                    <Image source={{ uri: image }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons name="cube-outline" size={18} color="#4b5563" />
                    </View>
                  )}
                  <View style={styles.meta}>
                    <Text style={styles.productTitle} numberOfLines={1}>
                      {p.title?.trim() || 'Untitled product'}
                    </Text>
                    <Text style={styles.productSub}>
                      {typeof p.price === 'number' ? `₦${Math.round(p.price).toLocaleString()}` : 'No price'} · Qty{' '}
                      {Number.isFinite(qty) ? Math.max(0, qty) : 0}
                    </Text>
                  </View>
                  <View style={styles.statusChip}>
                    <Text style={styles.statusText}>{String(p.status || 'draft').toUpperCase()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  fixedHeader: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    backgroundColor: BG,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: font.emphasis, color: '#fff', fontSize: 9 },
  scroll: { paddingHorizontal: 20, paddingTop: 12 },
  title: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.2),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 6,
  },
  sub: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 20,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fffbeb',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  bannerText: { flex: 1 },
  bannerTitle: {
    fontFamily: font.emphasis,
    fontSize: 15,
    letterSpacing: track.ui,
    color: '#92400e',
  },
  bannerBody: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#a16207',
    marginTop: 4,
  },
  pressed: { opacity: 0.92 },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  kpiCard: {
    width: '47%',
    backgroundColor: CARD,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  kpiValue: {
    fontFamily: font.display,
    fontSize: 22,
    color: FOREST,
    marginBottom: 4,
  },
  kpiLabel: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    letterSpacing: track.body,
  },
  sectionLabel: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.label,
    color: '#6b7280',
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  action: {
    width: '47%',
    backgroundColor: CARD,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  actionText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.ui,
    color: '#111827',
    textAlign: 'center',
  },
  listHead: {
    marginTop: 20,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAll: {
    fontFamily: font.emphasis,
    fontSize: 12,
    letterSpacing: track.ui,
    color: FOREST,
  },
  productsList: { gap: 10 },
  productRow: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: { width: 54, height: 54, borderRadius: 10, backgroundColor: '#e5e7eb' },
  thumbPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  meta: { flex: 1 },
  productTitle: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    letterSpacing: track.ui,
  },
  productSub: {
    marginTop: 3,
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  statusChip: {
    borderRadius: 999,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#86efac',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    fontFamily: font.emphasis,
    fontSize: 10,
    color: '#14532d',
    letterSpacing: track.label,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
  },
  emptyText: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
  },
});
