import React from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { listSellerProducts } from '@api/seller';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { useAuth } from '@store/AuthContext';
import type { MainStackParamList, SellerTabParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';

export function SellerProductsScreen() {
  const insets = useSafeAreaInsets();
  const { tokens } = useAuth();
  const tabNav = useNavigation<BottomTabNavigationProp<SellerTabParamList>>();
  const rootNav = tabNav.getParent<NativeStackNavigationProp<MainStackParamList>>();
  const productsQ = useQuery({
    queryKey: ['sellerProductsTab', tokens?.accessToken],
    queryFn: () => listSellerProducts({ accessToken: tokens?.accessToken, page: 1, limit: 40 }),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 30000,
  });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Text style={styles.title}>Products</Text>
        <Text style={styles.sub}>
          Manage your uploaded products ({Math.max(0, productsQ.data?.length ?? 0)})
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 108 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
          onPress={() => rootNav?.navigate('ProductCreate')}
        >
          <Ionicons name="add-circle" size={22} color="#ffffff" />
          <Text style={styles.ctaText}>Create product</Text>
        </Pressable>

        {productsQ.isLoading ? (
          <ActivityIndicator style={{ marginTop: 18 }} color={FOREST} />
        ) : productsQ.isError ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>Could not load products right now.</Text>
          </View>
        ) : (productsQ.data?.length ?? 0) === 0 ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>No products yet. Tap “Create product” to add one.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {(productsQ.data ?? []).map((p) => {
              const image = resolveMediaUrl(p.images?.[0]) || p.images?.[0];
              const qty = Number(p.inventory?.quantity ?? p.inventory?.stock ?? 0);
              return (
                <Pressable
                  key={p._id}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  onPress={() => rootNav?.navigate('ProductDetail', { productId: p._id })}
                >
                  {image ? (
                    <Image source={{ uri: image }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons name="cube-outline" size={18} color="#4b5563" />
                    </View>
                  )}
                  <View style={styles.meta}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {p.title?.trim() || 'Untitled product'}
                    </Text>
                    <Text style={styles.itemSub}>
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
  scroll: { paddingHorizontal: 20, paddingTop: 12 },
  title: {
    fontFamily: font.display,
    fontSize: 26,
    lineHeight: lh(26, 1.2),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 8,
  },
  sub: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 24,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: FOREST,
    paddingVertical: 16,
    borderRadius: 16,
  },
  ctaText: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#ffffff',
  },
  notice: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 14,
  },
  noticeText: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
  },
  list: { marginTop: 14, gap: 10 },
  row: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: { width: 58, height: 58, borderRadius: 10, backgroundColor: '#e5e7eb' },
  thumbPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  meta: { flex: 1 },
  itemTitle: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    letterSpacing: track.ui,
  },
  itemSub: {
    marginTop: 4,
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
  pressed: { opacity: 0.92 },
});
