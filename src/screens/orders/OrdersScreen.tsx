import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { DigitText } from '@components/DigitText';
import { resolveMediaUrl } from '@lib/mediaUrl';
import {
  confirmDelivery,
  getOrder,
  getOrders,
  getTrackingByOrder,
  type Order,
  type OrderStatus,
  updateOrderStatus,
  updateTracking,
  uploadTracking,
} from '@api/orders';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { font, lh, track } from '@theme/typography';
const STATUS_CHIPS = ['all', 'pending', 'shipped', 'delivered', 'cancelled'] as const;
const SELLER_NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: 'confirmed',
  confirmed: 'processing',
  processing: 'shipped',
};

function money(v?: number) {
  return `₦${Number(v ?? 0).toLocaleString()}`;
}

function date(iso?: string) {
  if (!iso) return 'Unknown date';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  return d.toLocaleDateString();
}

export function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { user, tokens } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const role: 'buyer' | 'seller' = user?.role === 'seller' ? 'seller' : 'buyer';
  const [activeChip, setActiveChip] = useState<(typeof STATUS_CHIPS)[number]>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [trackModal, setTrackModal] = useState(false);
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [eta, setEta] = useState('');
  const [sellerNotes, setSellerNotes] = useState('');

  const listQ = useInfiniteQuery({
    queryKey: ['orders', role, activeChip, tokens?.accessToken],
    queryFn: ({ pageParam }) =>
      getOrders({
        role,
        page: pageParam as number,
        limit: 20,
        status: activeChip === 'all' ? undefined : activeChip,
        accessToken: tokens?.accessToken,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const p = lastPage.pagination;
      return p.page < p.pages ? p.page + 1 : undefined;
    },
    enabled: Boolean(tokens?.accessToken),
  });
  const orders = useMemo(
    () => (listQ.data?.pages ?? []).flatMap((p) => p.orders).filter((o, i, arr) => arr.findIndex((x) => x._id === o._id) === i),
    [listQ.data?.pages],
  );

  const detailQ = useQuery({
    queryKey: ['orderDetail', selectedOrderId, tokens?.accessToken],
    queryFn: () => getOrder(selectedOrderId as string, tokens?.accessToken),
    enabled: Boolean(selectedOrderId && tokens?.accessToken),
  });

  const trackingQ = useQuery({
    queryKey: ['orderTracking', selectedOrderId, tokens?.accessToken],
    queryFn: () => getTrackingByOrder(selectedOrderId as string, tokens?.accessToken),
    enabled: Boolean(selectedOrderId && tokens?.accessToken),
  });

  const refreshAll = async () => {
    await listQ.refetch();
    if (selectedOrderId) {
      await detailQ.refetch();
      await trackingQ.refetch();
    }
  };

  const statusMutation = useMutation({
    mutationFn: async (input: { id: string; status: OrderStatus }) =>
      updateOrderStatus(input.id, input.status, tokens?.accessToken),
    onSuccess: async () => {
      await refreshAll();
      showToast('Order status updated', 'success');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async (orderId: string) => confirmDelivery(orderId, tokens?.accessToken),
    onSuccess: async () => {
      await refreshAll();
      showToast('Delivery confirmed', 'success');
    },
  });

  const trackingMutation = useMutation({
    mutationFn: async (input: { orderId: string; update: boolean }) => {
      const payload = {
        carrier: carrier.trim(),
        trackingNumber: trackingNumber.trim(),
        trackingUrl: trackingUrl.trim() || undefined,
        estimatedDelivery: eta.trim() || undefined,
        sellerNotes: sellerNotes.trim() || undefined,
      };
      if (input.update) return updateTracking(input.orderId, payload, tokens?.accessToken);
      return uploadTracking(input.orderId, payload, tokens?.accessToken);
    },
    onSuccess: async () => {
      setTrackModal(false);
      await refreshAll();
      showToast('Tracking saved successfully', 'success');
    },
  });

  const activeDetail = detailQ.data;
  const canConfirmDelivery = role === 'buyer' && activeDetail?.status === 'shipped';
  const sellerNext = activeDetail?.status ? SELLER_NEXT_STATUS[activeDetail.status] : undefined;
  const topImages = (o: Order) => (o.items ?? []).map((x) => resolveMediaUrl(x.product?.images?.[0])).filter(Boolean).slice(0, 3) as string[];

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.headerShell, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Orders</Text>
        <Text style={styles.subtitle}>
          {role === 'seller' ? 'Seller orders' : 'Your order history'}
        </Text>
      </View>

      <View style={styles.chipRow}>
        {STATUS_CHIPS.map((chip) => (
          <Pressable key={chip} style={[styles.chip, activeChip === chip && styles.chipActive]} onPress={() => setActiveChip(chip)}>
            <Text style={[styles.chipText, activeChip === chip && styles.chipTextActive]}>
              {chip[0].toUpperCase() + chip.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>
      </View>

      {listQ.isLoading && (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      )}

      {listQ.isError && !listQ.isLoading && (
        <View style={styles.center}>
          <Text style={styles.error}>{getUserFacingApiMessage(listQ.error, 'Failed to load orders.')}</Text>
        </View>
      )}

      {!listQ.isLoading && !listQ.isError && (
        <FlatList
          data={orders}
          keyExtractor={(item) => item._id}
          refreshControl={<RefreshControl refreshing={listQ.isRefetching} onRefresh={() => void listQ.refetch()} />}
          contentContainerStyle={[
            orders.length === 0 && styles.center,
            { paddingBottom: 108 + insets.bottom },
          ]}
          onEndReachedThreshold={0.2}
          onEndReached={() => {
            if (listQ.hasNextPage && !listQ.isFetchingNextPage) void listQ.fetchNextPage();
          }}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => setSelectedOrderId(item._id)}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <DigitText style={styles.orderNumber}>
                    {`#${item.orderNumber ?? item._id.slice(-8)}`}
                  </DigitText>
                  <DigitText style={styles.meta}>
                    {`${date(item.createdAt)} · ${money(item.totals?.total)}`}
                  </DigitText>
                  <Text style={styles.status}>Status: {item.status} {item.paymentStatus ? `· ${item.paymentStatus}` : ''}</Text>
                  <View style={styles.previewRow}>
                    {topImages(item).length > 0 ? (
                      topImages(item).map((img, idx) => (
                        <View key={`${item._id}-${idx}`} style={styles.previewDot}>
                          <Text style={styles.previewDotText}>{idx + 1}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.previewFallback}>No item preview</Text>
                    )}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#6b7280" />
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="file-tray-outline" size={62} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No order yet</Text>
              <Text style={styles.emptySub}>When you place an order, it will appear here.</Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
      <Modal visible={Boolean(selectedOrderId)} animationType="slide" transparent onRequestClose={() => setSelectedOrderId(null)}>
        <View style={styles.detailBackdrop}>
          <View style={[styles.detailCard, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>Order details</Text>
              <Pressable onPress={() => setSelectedOrderId(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color="#111827" />
              </Pressable>
            </View>
            {detailQ.isLoading ? <ActivityIndicator style={{ marginTop: 18 }} /> : null}
            {activeDetail ? (
              <FlatList
                data={activeDetail.timeline ?? trackingQ.data?.timeline ?? []}
                keyExtractor={(_, idx) => `tl-${idx}`}
                ListHeaderComponent={
                  <View style={{ gap: 8 }}>
                    <Text style={styles.detailLine}>Order #{activeDetail.orderNumber ?? activeDetail._id.slice(-8)}</Text>
                    <Text style={styles.detailLine}>Status: {activeDetail.status}</Text>
                    <Text style={styles.detailLine}>Total: {money(activeDetail.totals?.total)}</Text>
                    <Text style={styles.sectionLabel}>Items</Text>
                    {(activeDetail.items ?? []).map((it, idx) => (
                      <Text key={`${it._id ?? idx}`} style={styles.itemLine}>
                        {(it.product?.title ?? 'Item')} x{it.quantity ?? 1} - {money(it.subtotal ?? (it.unitPrice ?? 0) * (it.quantity ?? 1))}
                      </Text>
                    ))}
                    <Text style={styles.sectionLabel}>Shipping</Text>
                    <Text style={styles.itemLine}>
                      {[
                        activeDetail.shippingAddress?.fullName,
                        activeDetail.shippingAddress?.addressLine1,
                        activeDetail.shippingAddress?.city,
                        activeDetail.shippingAddress?.state,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'No shipping address'}
                    </Text>
                    <Text style={styles.sectionLabel}>Timeline</Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <Text style={styles.timelineLine}>
                    {(item.status ?? item.title ?? 'Update')} - {date(item.timestamp)}
                  </Text>
                )}
                ListFooterComponent={
                  <View style={{ marginTop: 12, gap: 10 }}>
                    {canConfirmDelivery ? (
                      <Pressable style={styles.primaryBtn} onPress={() => void confirmMutation.mutate(activeDetail._id)} disabled={confirmMutation.isPending}>
                        <Text style={styles.primaryBtnText}>{confirmMutation.isPending ? 'Confirming...' : 'Confirm delivery'}</Text>
                      </Pressable>
                    ) : null}
                    {role === 'seller' && sellerNext ? (
                      <Pressable
                        style={styles.primaryBtn}
                        onPress={() => void statusMutation.mutate({ id: activeDetail._id, status: sellerNext })}
                        disabled={statusMutation.isPending}
                      >
                        <Text style={styles.primaryBtnText}>{statusMutation.isPending ? 'Updating...' : `Move to ${sellerNext}`}</Text>
                      </Pressable>
                    ) : null}
                    {role === 'seller' ? (
                      <Pressable style={styles.secondaryBtn} onPress={() => setTrackModal(true)}>
                        <Text style={styles.secondaryBtnText}>Upload / update tracking</Text>
                      </Pressable>
                    ) : null}
                  </View>
                }
                contentContainerStyle={{ paddingBottom: 24 }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={trackModal} transparent animationType="fade" onRequestClose={() => setTrackModal(false)}>
        <Pressable style={styles.trackBackdrop} onPress={() => setTrackModal(false)}>
          <Pressable style={styles.trackCard} onPress={() => null}>
            <Text style={styles.trackTitle}>Tracking details</Text>
            <TextInput placeholder="Carrier (e.g. kwik)" placeholderTextColor="#9ca3af" style={styles.input} value={carrier} onChangeText={setCarrier} />
            <TextInput placeholder="Tracking number" placeholderTextColor="#9ca3af" style={styles.input} value={trackingNumber} onChangeText={setTrackingNumber} />
            <TextInput placeholder="Tracking URL (optional)" placeholderTextColor="#9ca3af" style={styles.input} value={trackingUrl} onChangeText={setTrackingUrl} />
            <TextInput placeholder="Estimated delivery ISO date (optional)" placeholderTextColor="#9ca3af" style={styles.input} value={eta} onChangeText={setEta} />
            <TextInput placeholder="Seller note (optional)" placeholderTextColor="#9ca3af" style={[styles.input, { minHeight: 72 }]} multiline value={sellerNotes} onChangeText={setSellerNotes} />
            <Pressable
              style={[styles.primaryBtn, (!trackingNumber.trim() || !carrier.trim()) && styles.disabled]}
              disabled={!trackingNumber.trim() || !carrier.trim() || trackingMutation.isPending || !selectedOrderId}
              onPress={() => {
                if (!selectedOrderId) return;
                const hasExisting = Boolean(detailQ.data?.delivery?.trackingNumber);
                void trackingMutation.mutate({ orderId: selectedOrderId, update: hasExisting });
              }}
            >
              <Text style={styles.primaryBtnText}>{trackingMutation.isPending ? 'Saving...' : 'Save tracking'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9F8',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerShell: {
    backgroundColor: '#F8F9F8',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontFamily: font.display,
    fontSize: 22,
    lineHeight: lh(22, 1.2),
    letterSpacing: track.title,
    color: '#111827',
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 14,
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
  },
  chipText: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  chipTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  error: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
  },
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderNumber: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    lineHeight: lh(16),
    color: '#111827',
  },
  meta: {
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: lh(11),
    letterSpacing: track.body,
    color: '#6b7280',
    marginTop: 4,
  },
  status: {
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: lh(11),
    letterSpacing: track.body,
    color: '#111827',
    marginTop: 4,
  },
  previewRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewDotText: {
    fontFamily: font.body,
    fontSize: 10,
    color: '#166534',
  },
  previewFallback: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#9ca3af',
  },
  empty: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#6b7280',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    color: '#374151',
  },
  emptySub: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#9ca3af',
  },
  detailBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-end',
  },
  detailCard: {
    maxHeight: '88%',
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailTitle: {
    fontFamily: font.emphasis,
    fontSize: 17,
    color: '#111827',
  },
  detailLine: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#374151',
  },
  sectionLabel: {
    marginTop: 10,
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
  },
  itemLine: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#4b5563',
  },
  timelineLine: {
    marginTop: 8,
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  primaryBtn: {
    backgroundColor: '#14532d',
    borderRadius: 999,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#ffffff',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#374151',
  },
  trackBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  trackCard: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
  },
  trackTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    color: '#111827',
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: font.body,
    fontSize: 13,
    color: '#111827',
    marginBottom: 10,
  },
  disabled: { opacity: 0.5 },
});

