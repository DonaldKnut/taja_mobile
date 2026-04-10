import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import axios from 'axios';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { clearCart, getCart, removeCartItem, updateCartItemQuantity } from '@api/cart';
import { createOrder } from '@api/orders';
import { createAddress, listAddresses } from '@api/addresses';
import { getPaymentsConfig, initCheckoutPayment, verifyPayment } from '@api/payments';
import { getWalletBalance } from '@api/wallet';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import type { MainStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';

export function CartScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp<MainStackParamList>>();
  const queryClient = useQueryClient();
  const { tokens, user } = useAuth();
  const { showToast } = useToast();
  const [imageIndexByItem, setImageIndexByItem] = useState<Record<string, number>>({});
  const [qtyHintByItem, setQtyHintByItem] = useState<Record<string, string>>({});
  const [qtyDraftByItem, setQtyDraftByItem] = useState<Record<string, string>>({});
  const [removeConfirm, setRemoveConfirm] = useState<{ visible: boolean; itemId?: string; itemTitle?: string }>({
    visible: false,
  });
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'paystack' | 'wallet'>('paystack');
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [manualReferenceMode, setManualReferenceMode] = useState(false);
  const [openedManualPaystack, setOpenedManualPaystack] = useState(false);
  const [newAddressLine, setNewAddressLine] = useState('');
  const [newAddressCity, setNewAddressCity] = useState('');
  const [newAddressState, setNewAddressState] = useState('');
  const [couponCode, setCouponCode] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['cart'],
    queryFn: () => getCart(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const addressesQ = useQuery({
    queryKey: ['checkoutAddresses', tokens?.accessToken],
    queryFn: () => listAddresses(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const walletQ = useQuery({
    queryKey: ['checkoutWalletBalance', tokens?.accessToken],
    queryFn: () => getWalletBalance(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });

  useFocusEffect(
    React.useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const cart = data ?? { items: [], totals: { subtotal: 0, total: 0 } };
  const items = cart.items;
  const grandTotal = cart.totals.total;
  const updateQtyMutation = useMutation({
    mutationFn: ({ itemId, quantity, productId }: { itemId: string; quantity: number; productId?: string }) =>
      updateCartItemQuantity(itemId, quantity, tokens?.accessToken, productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const removeItemMutation = useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId, tokens?.accessToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });
  const addAddressMutation = useMutation({
    mutationFn: () =>
      createAddress(
        {
          addressLine1: newAddressLine.trim(),
          city: newAddressCity.trim(),
          state: newAddressState.trim(),
        },
        tokens?.accessToken,
      ),
    onSuccess: async () => {
      setNewAddressLine('');
      setNewAddressCity('');
      setNewAddressState('');
      await addressesQ.refetch();
      showToast('Address added.', 'success');
    },
    onError: (e: unknown) => {
      showToast(e instanceof Error ? e.message : 'Could not add address.', 'error');
    },
  });
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const stage = { current: 'payment-init' as 'payment-init' | 'gateway' | 'order-create' };
      if (!selectedAddressId.trim()) throw new Error('Select a delivery address.');
      const normalizedItems = items
        .map((i) => ({
          productId: i.productId ?? '',
          quantity: Math.max(1, i.quantity),
          variantId: i.variantId,
        }))
        .filter((i) => i.productId);
      if (normalizedItems.length === 0) throw new Error('Your cart has invalid items. Please refresh.');
      let ref = '';
      if (paymentMethod === 'paystack') {
        if (!manualReferenceMode) {
          try {
            const returnUrl = 'taja://checkout/complete';
            const init = await initCheckoutPayment(
              {
                items: normalizedItems,
                shippingAddress: selectedAddressId.trim(),
                couponCode: couponCode.trim() || undefined,
                fromCart: true,
                channel: 'mobile',
                returnUrl,
              },
              tokens?.accessToken,
            );
            const checkoutUrl = String(init.checkoutUrl ?? '').trim();
            stage.current = 'gateway';
            if (!checkoutUrl) throw new Error('Payment init failed: no checkout URL returned.');
            const authResult = await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl);
            const parsed = authResult.type === 'success' ? Linking.parse(authResult.url) : null;
            const q = (parsed?.queryParams ?? {}) as Record<string, string | undefined>;
            const status = String(q.status ?? '').toLowerCase();
            ref = String(q.reference ?? init.reference ?? '').trim();
            if (status && status !== 'success') throw new Error('Payment was not completed.');
            if (!ref) throw new Error('Payment completed but no reference returned.');
            const verification = await verifyPayment({ reference: ref, provider: 'paystack' }, tokens?.accessToken);
            if (verification.verified === false) throw new Error('Payment verification failed.');
          } catch (e) {
            if (axios.isAxiosError(e) && e.response?.status === 404) {
              setManualReferenceMode(true);
              throw new Error('Backend checkout init not deployed yet. Complete Paystack payment and paste reference.');
            }
            throw e;
          }
        } else {
          ref = paymentReference.trim();
          if (!openedManualPaystack) {
            const cfg = await getPaymentsConfig(tokens?.accessToken);
            const checkoutUrl =
              (typeof cfg.checkoutUrl === 'string' && cfg.checkoutUrl.trim()) ||
              (typeof cfg.paymentUrl === 'string' && cfg.paymentUrl.trim()) ||
              '';
            if (!checkoutUrl) throw new Error('No Paystack checkout URL available.');
            await WebBrowser.openBrowserAsync(checkoutUrl);
            setOpenedManualPaystack(true);
            throw new Error('Paystack opened. Paste payment reference and tap Complete Purchase again.');
          }
          if (!ref) throw new Error('Enter your payment reference to complete order.');
          const verification = await verifyPayment({ reference: ref, provider: 'paystack' }, tokens?.accessToken);
          if (verification.verified === false) throw new Error('Payment verification failed.');
        }
      }
      stage.current = 'order-create';
      const order = await createOrder(
        {
          items: normalizedItems,
          shippingAddress: selectedAddressId.trim(),
          paymentMethod,
          paymentReference: ref || undefined,
          couponCode: couponCode.trim() || undefined,
          fromCart: true,
        },
        tokens?.accessToken,
      );
      await clearCart(tokens?.accessToken);
      return order;
    },
    onSuccess: async (order) => {
      await queryClient.invalidateQueries({ queryKey: ['cart'] });
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      setCheckoutVisible(false);
      setManualReferenceMode(false);
      setOpenedManualPaystack(false);
      setPaymentReference('');
      setCouponCode('');
      showToast('Order placed successfully.', 'success');
      navigation.navigate('MainTabs');
      Alert.alert('Order confirmed', `Order ${order.orderNumber || order._id.slice(-8)} is now processing.`);
    },
    onError: (e: unknown) => {
      showToast(e instanceof Error ? e.message : 'Checkout failed.', 'error');
    },
  });

  const onPlus = (itemId: string, productId: string | undefined, quantity: number, stock: number) => {
    if (updateQtyMutation.isPending) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: 'Updating quantity...' }));
      return;
    }
    if (stock <= 0) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: 'Out of stock.' }));
      return;
    }
    const next = Math.min(quantity + 1, stock);
    if (next !== quantity) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: '' }));
      setQtyDraftByItem((prev) => ({ ...prev, [itemId]: String(next) }));
      updateQtyMutation.mutate({ itemId, quantity: next, productId });
      return;
    }
    setQtyHintByItem((prev) => ({ ...prev, [itemId]: `Only ${stock} in stock.` }));
  };

  const onMinus = (itemId: string, productId: string | undefined, quantity: number, moq: number) => {
    if (updateQtyMutation.isPending) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: 'Updating quantity...' }));
      return;
    }
    if (quantity > moq) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: '' }));
      const next = quantity - 1;
      setQtyDraftByItem((prev) => ({ ...prev, [itemId]: String(next) }));
      updateQtyMutation.mutate({ itemId, quantity: next, productId });
      return;
    }
    setQtyHintByItem((prev) => ({ ...prev, [itemId]: `Minimum order is ${moq}.` }));
  };

  const onQtyChange = (itemId: string, value: string) => {
    const clean = value.replace(/[^\d]/g, '');
    setQtyDraftByItem((prev) => ({ ...prev, [itemId]: clean }));
  };

  const commitTypedQty = (
    itemId: string,
    productId: string | undefined,
    quantity: number,
    moq: number,
    stock: number,
  ) => {
    const raw = qtyDraftByItem[itemId];
    if (raw == null) return;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setQtyDraftByItem((prev) => ({ ...prev, [itemId]: String(quantity) }));
      return;
    }

    if (updateQtyMutation.isPending) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: 'Updating quantity...' }));
      return;
    }

    if (stock <= 0) {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: 'Out of stock.' }));
      setQtyDraftByItem((prev) => ({ ...prev, [itemId]: String(quantity) }));
      return;
    }

    const clamped = Math.max(moq, Math.min(parsed, stock));
    if (clamped !== parsed) {
      if (parsed < moq) {
        setQtyHintByItem((prev) => ({ ...prev, [itemId]: `Minimum order is ${moq}.` }));
      } else {
        setQtyHintByItem((prev) => ({ ...prev, [itemId]: `Only ${stock} in stock.` }));
      }
    } else {
      setQtyHintByItem((prev) => ({ ...prev, [itemId]: '' }));
    }

    setQtyDraftByItem((prev) => ({ ...prev, [itemId]: String(clamped) }));
    if (clamped !== quantity) {
      updateQtyMutation.mutate({ itemId, quantity: clamped, productId });
    }
  };

  const getResolvedImages = (images: string[]) =>
    images.map((i) => resolveMediaUrl(i)).filter(Boolean) as string[];

  const goPrevImage = (itemId: string, count: number) => {
    setImageIndexByItem((prev) => {
      const cur = prev[itemId] ?? 0;
      return { ...prev, [itemId]: (cur - 1 + count) % count };
    });
  };

  const goNextImage = (itemId: string, count: number) => {
    setImageIndexByItem((prev) => {
      const cur = prev[itemId] ?? 0;
      return { ...prev, [itemId]: (cur + 1) % count };
    });
  };

  const confirmRemoveItem = (itemId: string, itemTitle: string) => {
    setRemoveConfirm({ visible: true, itemId, itemTitle });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.headerShell, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.header}>
        <Pressable style={styles.headIcon} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.title}>Your items</Text>
        <Pressable style={styles.headIcon}>
          <Ionicons name="ellipsis-vertical" size={18} color="#111827" />
        </Pressable>
      </View>
      </View>

      {isLoading && (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      )}

      {isError && !isLoading && (
        <View style={styles.center}>
          <Text style={styles.error}>Failed to load cart.</Text>
        </View>
      )}

      {!isLoading && !isError && (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 138 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {items.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.empty}>No items in cart yet.</Text>
            </View>
          ) : (
            items.map((item) => {
              const draftQty = Number.parseInt(qtyDraftByItem[item.itemId] ?? String(item.quantity), 10);
              const isOverStockDraft = Number.isFinite(draftQty) && draftQty > item.stock;
              return (
              <View key={item.itemId} style={[styles.card, styles.heroCard]}>
                {(() => {
                  const gallery = getResolvedImages(item.images);
                  const active = imageIndexByItem[item.itemId] ?? 0;
                  const imageUri = gallery[active % Math.max(gallery.length, 1)];
                  return (
                    <View style={[styles.heroImageWrap, styles.heroImageFrame]}>
                      {imageUri ? (
                        <Image
                          source={{ uri: imageUri }}
                          style={[styles.itemImage, styles.heroImage]}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={[styles.itemImage, styles.heroImage]} />
                      )}
                      {gallery.length > 1 ? (
                        <>
                          <Pressable
                            style={[styles.heroControlBtn, styles.heroControlLeft]}
                            onPress={() => goPrevImage(item.itemId, gallery.length)}
                          >
                            <Ionicons name="chevron-back" size={14} color="#111827" />
                          </Pressable>
                          <Pressable
                            style={[styles.heroControlBtn, styles.heroControlRight]}
                            onPress={() => goNextImage(item.itemId, gallery.length)}
                          >
                            <Ionicons name="chevron-forward" size={14} color="#111827" />
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                  );
                })()}
                <View style={styles.cardBody}>
                  <View style={styles.topRow}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Pressable onPress={() => confirmRemoveItem(item.itemId, item.title)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color="#6b7280" />
                    </Pressable>
                  </View>
                  {item.variantName ? <Text style={styles.shopLine}>{item.variantName}</Text> : null}
                  <Text style={styles.shopLine}>In stock: {Math.max(0, item.stock)}</Text>
                  {item.sellerName ? (
                    <View style={styles.sellerRow}>
                      {item.sellerImage ? (
                        <Image source={{ uri: resolveMediaUrl(item.sellerImage) || item.sellerImage }} style={styles.sellerAvatar} />
                      ) : (
                        <View style={styles.sellerAvatarFallback}>
                          <Ionicons name="storefront-outline" size={12} color="#14532d" />
                        </View>
                      )}
                      <Text style={styles.sellerText} numberOfLines={1}>
                        Seller: {item.sellerName}
                      </Text>
                      <Pressable
                        style={styles.messageBtn}
                        onPress={() => {
                          if (!item.sellerId) {
                            Alert.alert('Chat', 'Seller chat is unavailable for this item.');
                            return;
                          }
                          navigation.navigate('Chat', {
                            sellerId: item.sellerId,
                            productId: item.productId,
                            productTitle: item.title,
                            productImage: item.images[0],
                            sellerName: item.sellerName,
                          });
                        }}
                        hitSlop={8}
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={14} color="#0f5132" />
                      </Pressable>
                    </View>
                  ) : null}
                  <View style={styles.priceRow}>
                    <Text style={styles.label}>Unit price</Text>
                    <Text style={styles.value}>₦{Math.round(item.unitPrice).toLocaleString()}</Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={styles.label}>Quantity</Text>
                    <View style={styles.qtyControl}>
                      <Pressable
                        style={styles.qtyBtn}
                        onPress={() => onMinus(item.itemId, item.productId, item.quantity, item.moq)}
                        hitSlop={10}
                      >
                        <Ionicons name="remove" size={14} color="#111827" />
                      </Pressable>
                      <TextInput
                        value={qtyDraftByItem[item.itemId] ?? String(item.quantity)}
                        onChangeText={(value) => onQtyChange(item.itemId, value)}
                        onSubmitEditing={() =>
                          commitTypedQty(item.itemId, item.productId, item.quantity, item.moq, item.stock)
                        }
                        onBlur={() => commitTypedQty(item.itemId, item.productId, item.quantity, item.moq, item.stock)}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        style={styles.qtyInput}
                        maxLength={4}
                        textAlign="center"
                      />
                      <Pressable
                        style={[styles.qtyBtn, styles.qtyBtnActive, isOverStockDraft && styles.qtyBtnDisabled]}
                        onPress={() => onPlus(item.itemId, item.productId, item.quantity, item.stock)}
                        disabled={isOverStockDraft}
                        hitSlop={10}
                      >
                        <Ionicons name="add" size={14} color={isOverStockDraft ? '#9ca3af' : '#111827'} />
                      </Pressable>
                    </View>
                  </View>
                  {qtyHintByItem[item.itemId] ? <Text style={styles.qtyHint}>{qtyHintByItem[item.itemId]}</Text> : null}
                  <View style={styles.priceRow}>
                    <Text style={styles.totalLine}>₦{Math.round(item.subtotal).toLocaleString()}</Text>
                  </View>
                </View>
              </View>
            );
            })
          )}
        </ScrollView>
      )}

      <View style={[styles.checkoutBar, { bottom: 10 + insets.bottom }]}>
        <View>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>₦{Math.round(grandTotal).toLocaleString()}</Text>
        </View>
        <Pressable style={styles.payBtn} onPress={() => setCheckoutVisible(true)} disabled={items.length === 0}>
          <Text style={styles.payText}>Checkout</Text>
        </Pressable>
      </View>

      <Modal visible={checkoutVisible} transparent animationType="slide" onRequestClose={() => setCheckoutVisible(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Checkout</Text>
              <Pressable onPress={() => setCheckoutVisible(false)}>
                <Ionicons name="close" size={20} color="#111827" />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: 10 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.sheetLabel}>Shipping address</Text>
              {(addressesQ.data ?? []).map((a) => {
                const id = a._id || a.id || '';
                return (
                  <Pressable key={id} style={[styles.addrRow, selectedAddressId === id && styles.addrRowActive]} onPress={() => setSelectedAddressId(id)}>
                    <Text style={styles.addrLine}>{a.addressLine1 || 'Address'}</Text>
                    <Text style={styles.addrSub}>{[a.city, a.state].filter(Boolean).join(', ')}</Text>
                  </Pressable>
                );
              })}
              <View style={styles.newAddrCard}>
                <TextInput placeholder="New address line" placeholderTextColor="#9ca3af" style={styles.inlineInput} value={newAddressLine} onChangeText={setNewAddressLine} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput placeholder="City" placeholderTextColor="#9ca3af" style={[styles.inlineInput, { flex: 1 }]} value={newAddressCity} onChangeText={setNewAddressCity} />
                  <TextInput placeholder="State" placeholderTextColor="#9ca3af" style={[styles.inlineInput, { flex: 1 }]} value={newAddressState} onChangeText={setNewAddressState} />
                </View>
                <Pressable style={styles.smallBtn} onPress={() => addAddressMutation.mutate()} disabled={!newAddressLine.trim()}>
                  <Text style={styles.smallBtnText}>Add address</Text>
                </Pressable>
              </View>

              <Text style={styles.sheetLabel}>Payment method</Text>
              <View style={styles.methodRow}>
                <Pressable style={[styles.methodChip, paymentMethod === 'paystack' && styles.methodChipActive]} onPress={() => setPaymentMethod('paystack')}>
                  <Text style={[styles.methodText, paymentMethod === 'paystack' && styles.methodTextActive]}>Paystack</Text>
                </Pressable>
                <Pressable style={[styles.methodChip, paymentMethod === 'wallet' && styles.methodChipActive]} onPress={() => setPaymentMethod('wallet')}>
                  <Text style={[styles.methodText, paymentMethod === 'wallet' && styles.methodTextActive]}>Wallet</Text>
                </Pressable>
              </View>
              <Text style={styles.walletHint}>
                Wallet balance: ₦{Math.round(Number(walletQ.data?.availableBalance ?? walletQ.data?.balance ?? 0)).toLocaleString()}
              </Text>
              {paymentMethod === 'paystack' ? (
                <>
                  <Text style={styles.walletHint}>
                    {manualReferenceMode
                      ? 'Backend init endpoint is unavailable. Complete Paystack payment and paste reference.'
                      : 'You will be redirected to Paystack and returned automatically.'}
                  </Text>
                  {manualReferenceMode ? (
                    <TextInput
                      placeholder="Payment reference"
                      placeholderTextColor="#9ca3af"
                      style={styles.inlineInput}
                      value={paymentReference}
                      onChangeText={setPaymentReference}
                      autoCapitalize="none"
                    />
                  ) : null}
                </>
              ) : null}
              <TextInput
                placeholder="Coupon code (optional)"
                placeholderTextColor="#9ca3af"
                style={styles.inlineInput}
                value={couponCode}
                onChangeText={setCouponCode}
                autoCapitalize="characters"
              />
            </ScrollView>
            <Pressable style={[styles.payBtn, checkoutMutation.isPending && styles.payBtnDisabled]} onPress={() => checkoutMutation.mutate()} disabled={checkoutMutation.isPending}>
              <Text style={styles.payText}>{checkoutMutation.isPending ? 'Processing...' : 'Complete Purchase'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={removeConfirm.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setRemoveConfirm({ visible: false })}
      >
        <Pressable style={styles.confirmBackdrop} onPress={() => setRemoveConfirm({ visible: false })}>
          <Pressable style={styles.confirmCard} onPress={() => null}>
            <View style={styles.confirmIconWrap}>
              <Ionicons name="trash-outline" size={18} color="#ffffff" />
            </View>
            <Text style={styles.confirmTitle}>Remove item?</Text>
            <Text style={styles.confirmMessage}>
              {removeConfirm.itemTitle
                ? `Do you want to remove "${removeConfirm.itemTitle}" from your cart?`
                : 'Do you want to remove this item from your cart?'}
            </Text>
            <View style={styles.confirmActions}>
              <Pressable style={styles.confirmCancelBtn} onPress={() => setRemoveConfirm({ visible: false })}>
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.confirmRemoveBtn}
                onPress={() => {
                  const id = removeConfirm.itemId;
                  setRemoveConfirm({ visible: false });
                  if (id) removeItemMutation.mutate(id);
                }}
              >
                <Text style={styles.confirmRemoveText}>Remove</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  headerShell: {
    backgroundColor: '#F9FAFB',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  title: {
    fontFamily: font.display,
    fontSize: 20,
    lineHeight: lh(22, 1.2),
    letterSpacing: track.display,
    color: '#111827',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  error: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
  },
  card: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  heroCard: {},
  heroImageWrap: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  heroImageFrame: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  heroControlBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    position: 'absolute',
    top: '50%',
    marginTop: -12,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroControlLeft: { left: 6 },
  heroControlRight: { right: 6 },
  itemImage: { width: 84, height: 84, borderRadius: 14, backgroundColor: '#f3f4f6' },
  heroImage: { width: 108, height: 108 },
  cardBody: { flex: 1, minWidth: 0, paddingBottom: 2, paddingRight: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemName: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: '#111827',
    flex: 1,
  },
  shopLine: {
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: track.body,
    color: '#6b7280',
    marginTop: 2,
  },
  sellerRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 2,
  },
  sellerText: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: track.body,
    color: '#374151',
  },
  sellerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e5e7eb',
  },
  sellerAvatarFallback: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#d1fae5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRow: { marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 3,
    zIndex: 5,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  qtyBtnActive: {
    backgroundColor: '#ffffff',
  },
  qtyBtnDisabled: {
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  label: {
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: lh(12),
    letterSpacing: track.body,
    color: '#6b7280',
  },
  value: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  qtyInput: {
    minWidth: 36,
    paddingHorizontal: 2,
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#111827',
    textAlign: 'center',
  },
  qtyHint: {
    marginTop: 4,
    fontFamily: font.body,
    fontSize: 11,
    lineHeight: lh(11, 1.2),
    letterSpacing: track.body,
    color: '#b91c1c',
  },
  totalLine: {
    marginTop: 4,
    marginLeft: 'auto',
    fontFamily: font.display,
    fontSize: 18,
    color: '#15803d',
  },
  checkoutBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  totalLabel: { fontFamily: font.body, fontSize: 13, color: '#6b7280', letterSpacing: track.body },
  totalAmount: { fontFamily: font.display, fontSize: 26, color: '#111827', marginTop: -2 },
  payBtn: {
    minWidth: 140,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#15803d',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  payBtnDisabled: { opacity: 0.6 },
  payText: { fontFamily: font.emphasis, fontSize: 15, color: '#ffffff', letterSpacing: track.ui },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  sheetTitle: { fontFamily: font.display, fontSize: 20, color: '#111827' },
  sheetLabel: { marginTop: 8, marginBottom: 8, fontFamily: font.emphasis, fontSize: 13, color: '#6b7280' },
  addrRow: { borderWidth: 1, borderColor: '#f3f4f6', borderRadius: 16, backgroundColor: '#f9fafb', padding: 14, marginBottom: 10 },
  addrRowActive: { borderColor: '#86efac', backgroundColor: '#ecfdf5', borderWidth: 1.5 },
  addrLine: { fontFamily: font.emphasis, color: '#111827', fontSize: 14 },
  addrSub: { marginTop: 4, fontFamily: font.body, color: '#4b5563', fontSize: 13 },
  newAddrCard: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 16, backgroundColor: '#fff', padding: 14, marginBottom: 14 },
  inlineInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: font.body,
    fontSize: 14,
    color: '#111827',
    marginBottom: 8,
    backgroundColor: '#f9fafb',
  },
  smallBtn: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#ffffff' },
  smallBtnText: { fontFamily: font.emphasis, color: '#374151', fontSize: 13 },
  methodRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  methodChip: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#f9fafb' },
  methodChipActive: { borderColor: '#15803d', backgroundColor: '#ecfdf5', borderWidth: 1.5 },
  methodText: { fontFamily: font.body, color: '#4b5563', fontSize: 13 },
  methodTextActive: { fontFamily: font.emphasis, color: '#14532d' },
  walletHint: { fontFamily: font.body, color: '#6b7280', fontSize: 13, marginBottom: 10, lineHeight: lh(13, 1.4) },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  confirmIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  confirmTitle: {
    fontFamily: font.display,
    fontSize: 20,
    color: '#111827',
    textAlign: 'center',
  },
  confirmMessage: {
    marginTop: 8,
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14, 1.4),
    letterSpacing: track.body,
    color: '#4b5563',
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  confirmActions: {
    marginTop: 24,
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  confirmCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  confirmCancelText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#374151',
  },
  confirmRemoveBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dc2626',
  },
  confirmRemoveText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#ffffff',
  },
  empty: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#6b7280',
    marginTop: 40,
  },
});
