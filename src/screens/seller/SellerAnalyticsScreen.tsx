import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { getSellerAnalytics, type SellerAnalyticsPeriod } from '@api/seller';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';
const PERIODS: SellerAnalyticsPeriod[] = ['7d', '30d', '90d', 'all'];

export function SellerAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const { tokens } = useAuth();
  const { showToast } = useToast();
  const [period, setPeriod] = useState<SellerAnalyticsPeriod>('30d');
  const analyticsQ = useQuery({
    queryKey: ['sellerAnalytics', period, tokens?.accessToken],
    queryFn: () => getSellerAnalytics(period, tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 45000,
  });
  const stats = analyticsQ.data?.stats ?? {};
  const charts = analyticsQ.data?.charts ?? {};
  const revenueByDay = charts.revenueByDay ?? [];
  const ordersByDay = charts.ordersByDay ?? [];
  const topProducts = charts.topProducts ?? [];
  const ordersByStatus = charts.ordersByStatus ?? [];
  const revenueByMethod = charts.revenueByPaymentMethod ?? [];
  const maxRevenue = useMemo(
    () => Math.max(1, ...revenueByDay.map((x) => Math.max(0, Number(x.revenue ?? 0)))),
    [revenueByDay],
  );
  const maxOrders = useMemo(
    () => Math.max(1, ...ordersByDay.map((x) => Math.max(0, Number(x.orders ?? 0)))),
    [ordersByDay],
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Text style={styles.title}>Shop Performance</Text>
        <Text style={styles.sub}>Seller analytics with period filters and breakdowns.</Text>
        <View style={styles.chipRow}>
          {PERIODS.map((p) => {
            const active = period === p;
            return (
              <Pressable key={p} style={[styles.chip, active && styles.chipActive]} onPress={() => setPeriod(p)}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{p}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 108 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {analyticsQ.isLoading ? <ActivityIndicator style={{ marginTop: 16 }} color={FOREST} /> : null}
        {analyticsQ.isError ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>Could not load analytics.</Text>
            <Pressable
              style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              onPress={() => {
                showToast('Retrying analytics...', 'info');
                void analyticsQ.refetch();
              }}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.kpiRow}>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>₦{Math.round(Number(stats.totalRevenue ?? 0)).toLocaleString()}</Text>
            <Text style={styles.kpiLabel}>Total revenue</Text>
            <Text style={styles.kpiSub}>Δ {Number(stats.revenueChange ?? 0)}%</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{Math.max(0, Number(stats.totalOrders ?? 0)).toLocaleString()}</Text>
            <Text style={styles.kpiLabel}>Total orders</Text>
            <Text style={styles.kpiSub}>Δ {Number(stats.ordersChange ?? 0)}%</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{Number(stats.averageRating ?? 0).toFixed(1)}</Text>
            <Text style={styles.kpiLabel}>Store rating</Text>
            <Text style={styles.kpiSub}>{Math.max(0, Number(stats.reviewCount ?? 0))} reviews</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiValue}>{Math.max(0, Number(stats.totalProducts ?? 0)).toLocaleString()}</Text>
            <Text style={styles.kpiLabel}>Products listed</Text>
            <Text style={styles.kpiSub}>{Math.max(0, Number(stats.followerCount ?? 0))} followers</Text>
          </View>
        </View>

        <Text style={styles.section}>Revenue trend</Text>
        <View style={styles.chartCard}>
          {(revenueByDay.length > 0 ? revenueByDay : [{ date: '—', revenue: 0 }]).map((pt, idx) => {
            const v = Math.max(0, Number(pt.revenue ?? 0));
            const widthPct = `${Math.max(4, Math.round((v / maxRevenue) * 100))}%`;
            return (
              <View key={`rev-${idx}`} style={styles.barRow}>
                <Text style={styles.barLabel}>{String(pt.date || '—').slice(5)}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: widthPct }]} />
                </View>
                <Text style={styles.barValue}>₦{Math.round(v).toLocaleString()}</Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.section}>Orders trend</Text>
        <View style={styles.chartCard}>
          {(ordersByDay.length > 0 ? ordersByDay : [{ date: '—', orders: 0 }]).map((pt, idx) => {
            const v = Math.max(0, Number(pt.orders ?? 0));
            const widthPct = `${Math.max(4, Math.round((v / maxOrders) * 100))}%`;
            return (
              <View key={`ord-${idx}`} style={styles.barRow}>
                <Text style={styles.barLabel}>{String(pt.date || '—').slice(5)}</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFillAlt, { width: widthPct }]} />
                </View>
                <Text style={styles.barValue}>{v}</Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.section}>Top products</Text>
        <View style={styles.chartCard}>
          {(topProducts.length > 0 ? topProducts : [{ name: 'No products yet', revenue: 0, orders: 0 }]).map((p, idx) => {
            const image = resolveMediaUrl(p.image) || p.image;
            return (
              <View key={`tp-${idx}`} style={styles.topRow}>
                {image ? <Image source={{ uri: image }} style={styles.thumb} /> : <View style={styles.thumbFallback} />}
                <View style={{ flex: 1 }}>
                  <Text style={styles.topName} numberOfLines={1}>{p.name || 'Product'}</Text>
                  <Text style={styles.topMeta}>
                    {Math.max(0, Number(p.orders ?? 0))} orders · ₦{Math.round(Number(p.revenue ?? 0)).toLocaleString()}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={styles.section}>Orders by status</Text>
        <View style={styles.chartCard}>
          {(ordersByStatus.length > 0 ? ordersByStatus : [{ status: 'pending', count: 0 }]).map((s, idx) => (
            <View key={`st-${idx}`} style={styles.simpleRow}>
              <Text style={styles.simpleLabel}>{String(s.status || 'unknown')}</Text>
              <Text style={styles.simpleValue}>{Math.max(0, Number(s.count ?? 0))}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>Revenue by payment method</Text>
        <View style={styles.chartCard}>
          {(revenueByMethod.length > 0 ? revenueByMethod : [{ method: 'paystack', revenue: 0 }]).map((m, idx) => (
            <View key={`pm-${idx}`} style={styles.simpleRow}>
              <Text style={styles.simpleLabel}>{String(m.method || 'unknown')}</Text>
              <Text style={styles.simpleValue}>₦{Math.round(Number(m.revenue ?? 0)).toLocaleString()}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  fixedHeader: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    backgroundColor: BG,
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
    marginBottom: 10,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: '#dcfce7', borderColor: '#86efac' },
  chipText: { fontFamily: font.body, fontSize: 12, color: '#374151' },
  chipTextActive: { fontFamily: font.emphasis, color: '#14532d' },
  kpiRow: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: {
    width: '47%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  kpiValue: { fontFamily: font.display, fontSize: 20, color: '#111827' },
  kpiLabel: { marginTop: 4, fontFamily: font.body, fontSize: 12, color: '#6b7280' },
  kpiSub: { marginTop: 2, fontFamily: font.body, fontSize: 11, color: '#9ca3af' },
  section: {
    marginTop: 16,
    marginBottom: 8,
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.label,
    color: '#6b7280',
  },
  chartCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 10,
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  barLabel: {
    width: 42,
    fontFamily: font.body,
    fontSize: 11,
    color: '#6b7280',
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
    overflow: 'hidden',
  },
  barFill: { height: 8, backgroundColor: '#16a34a', borderRadius: 6 },
  barFillAlt: { height: 8, backgroundColor: '#0ea5e9', borderRadius: 6 },
  barValue: { width: 76, textAlign: 'right', fontFamily: font.body, fontSize: 11, color: '#374151' },
  topRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 },
  thumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#e5e7eb' },
  thumbFallback: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#f3f4f6' },
  topName: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  topMeta: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: '#6b7280' },
  simpleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  simpleLabel: { fontFamily: font.body, fontSize: 13, color: '#374151' },
  simpleValue: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  errorCard: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
  },
  errorText: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#9f1239',
  },
  retry: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#fb7185',
    backgroundColor: '#fff',
  },
  retryText: { fontFamily: font.emphasis, fontSize: 12, color: '#9f1239' },
  pressed: { opacity: 0.92 },
});
