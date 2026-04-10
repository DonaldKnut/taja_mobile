import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { fetchProductById, fetchProductBySlug } from '@api/productsPublic';
import { addToCart } from '@api/cart';
import type { MainStackParamList } from '@navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font, lh, track } from '@theme/typography';

const FOREST = '#1B3022';
const BG = '#F8F9F8';
const GREEN = '#4CAF66';
const GREEN_DEEP = '#1E7A3D';
const MINT_SOFT = '#c8e6c9';

function parseProduct(raw: unknown): {
  title: string;
  images: string[];
  priceLabel: string;
  priceNumber: number;
  description: string;
  categoryLabel: string;
  sellerName: string;
  sellerId?: string;
  /** Raw path/URL for seller avatar (resolved with resolveMediaUrl in UI). */
  sellerAvatarRaw?: string;
  shopName: string;
  shopId?: string;
  shopSlug?: string;
  shopLogoRaw?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      title: 'Product',
      images: [],
      priceLabel: '—',
      priceNumber: 0,
      description: '',
      categoryLabel: 'General',
      sellerName: 'Store',
      sellerId: undefined,
      sellerAvatarRaw: undefined,
      shopName: 'Official Store',
      shopId: undefined,
      shopSlug: undefined,
      shopLogoRaw: undefined,
    };
  }
  const o = raw as Record<string, unknown>;
  const title = typeof o.title === 'string' ? o.title : 'Product';
  const imgs = Array.isArray(o.images)
    ? o.images.filter((x): x is string => typeof x === 'string')
    : [];
  const price = typeof o.price === 'number' ? o.price : null;
  const priceLabel =
    price != null && !Number.isNaN(price) ? `₦${Math.round(price).toLocaleString()}` : '—';
  const priceNumber = price != null && !Number.isNaN(price) ? Math.max(0, Math.round(price)) : 0;
  const desc =
    typeof o.description === 'string'
      ? o.description
      : typeof o.longDescription === 'string'
        ? o.longDescription
        : '';

  const categoryRaw = o.category;
  const categoryLabel =
    typeof categoryRaw === 'string'
      ? categoryRaw
      : categoryRaw && typeof categoryRaw === 'object' && typeof (categoryRaw as { name?: unknown }).name === 'string'
        ? ((categoryRaw as { name: string }).name || 'General')
        : 'General';

  const shop =
    o.shop && typeof o.shop === 'object'
      ? (o.shop as { shopName?: unknown; _id?: unknown; shopSlug?: unknown; logo?: unknown })
      : null;
  const seller =
    o.seller && typeof o.seller === 'object'
      ? (o.seller as { fullName?: unknown; _id?: unknown; avatar?: unknown; profileImage?: unknown; image?: unknown })
      : null;
  const sellerName = typeof seller?.fullName === 'string' && seller.fullName.trim() ? seller.fullName : 'Store';
  const shopName = typeof shop?.shopName === 'string' && shop.shopName.trim() ? shop.shopName : 'Official Store';
  const sellerId = typeof seller?._id === 'string' && seller._id.trim() ? seller._id : undefined;
  const shopId = typeof shop?._id === 'string' && shop._id.trim() ? shop._id : undefined;
  const shopSlug = typeof shop?.shopSlug === 'string' && shop.shopSlug.trim() ? shop.shopSlug : undefined;

  const sellerAvatarRaw =
    (typeof seller?.avatar === 'string' && seller.avatar.trim()) ||
    (typeof seller?.profileImage === 'string' && seller.profileImage.trim()) ||
    (typeof seller?.image === 'string' && seller.image.trim()) ||
    undefined;
  const shopLogoRaw = typeof shop?.logo === 'string' && shop.logo.trim() ? shop.logo : undefined;

  return {
    title,
    images: imgs,
    priceLabel,
    priceNumber,
    description: desc,
    categoryLabel,
    sellerName,
    sellerId,
    sellerAvatarRaw,
    shopName,
    shopId,
    shopSlug,
    shopLogoRaw,
  };
}

function getProductId(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o._id === 'string' && o._id.trim().length > 0) return o._id.trim();
  if (typeof o.id === 'string' && o.id.trim().length > 0) return o.id.trim();
  return null;
}

const { width: W } = Dimensions.get('window');

export function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList, 'ProductDetail'>>();
  const queryClient = useQueryClient();
  const route = useRoute<RouteProp<MainStackParamList, 'ProductDetail'>>();
  const { slug, productId } = route.params;
  const { tokens } = useAuth();
  const { showToast } = useToast();
  const token = tokens?.accessToken;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['productDetail', slug ?? '', productId ?? '', token ?? 'anon'],
    queryFn: async () => {
      if (slug) {
        try {
          return await fetchProductBySlug(slug, token);
        } catch {
          // Some backends treat slug route inconsistently; fallback to id-or-slug endpoint.
          return fetchProductById(slug, token);
        }
      }
      if (productId) return fetchProductById(productId, token);
      throw new Error('Missing product reference');
    },
    enabled: Boolean(slug || productId),
    retry: 1,
  });

  const parsed = useMemo(() => parseProduct(data), [data]);
  const sellerAvatarUri = useMemo(() => {
    const raw = parsed.sellerAvatarRaw || parsed.shopLogoRaw;
    if (!raw) return undefined;
    const u = resolveMediaUrl(raw);
    return typeof u === 'string' && u.length > 0 ? u : undefined;
  }, [parsed.sellerAvatarRaw, parsed.shopLogoRaw]);
  const [fav, setFav] = useState(false);
  const [following, setFollowing] = useState(true);
  const [qty, setQty] = useState(3);
  const [imageIndex, setImageIndex] = useState(0);
  const [cartModal, setCartModal] = useState<{ visible: boolean; title: string; message: string; error?: boolean }>(
    { visible: false, title: '', message: '', error: false },
  );
  const heroListRef = useRef<FlatList<string> | null>(null);
  const images = parsed.images.length > 0 ? parsed.images : [];
  const resolvedImages = images.map((img) => resolveMediaUrl(img)).filter(Boolean) as string[];
  const total = parsed.priceNumber * Math.max(qty, 1);
  const productRef = getProductId(data) || (typeof productId === 'string' ? productId : null);

  const errMsg = error instanceof Error ? error.message : 'Something went wrong';
  const goPrev = () =>
    setImageIndex((i) => (resolvedImages.length > 0 ? (i - 1 + resolvedImages.length) % resolvedImages.length : 0));
  const goNext = () => setImageIndex((i) => (resolvedImages.length > 0 ? (i + 1) % resolvedImages.length : 0));
  const onHeroScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const w = e.nativeEvent.layoutMeasurement.width || 1;
    setImageIndex(Math.round(x / w));
  };
  const onAddToCart = () => {
    if (!token) {
      setCartModal({
        visible: true,
        title: 'Sign in required',
        message: 'Please sign in again to add items to your cart.',
        error: true,
      });
      return;
    }
    if (!productRef) {
      setCartModal({
        visible: true,
        title: 'Cart',
        message: 'Could not identify this product. Please reopen it and try again.',
        error: true,
      });
      return;
    }
    void addToCart({ productId: productRef, quantity: Math.max(1, qty), accessToken: token })
      .then((cart) => {
        queryClient.setQueryData(['cart'], cart);
        void queryClient.invalidateQueries({ queryKey: ['cart'] });
        setCartModal({
          visible: true,
          title: 'Added to cart',
          message: `${parsed.title} x${Math.max(1, qty)}`,
          error: false,
        });
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error && err.message.trim().length > 0
            ? err.message
            : 'Please try again in a moment.';
        setCartModal({
          visible: true,
          title: 'Failed to add item',
          message,
          error: true,
        });
      });
  };

  const onMessageSeller = () => {
    const sellerId = parsed.sellerId;
    if (!sellerId) {
      setCartModal({
        visible: true,
        title: 'Chat unavailable',
        message: 'Could not find this seller profile.',
        error: true,
      });
      return;
    }
    navigation.navigate('Chat', {
      sellerId,
      productId: productRef ?? undefined,
      productTitle: parsed.title,
      productImage: resolvedImages[0],
      shopId: parsed.shopId,
      sellerName: parsed.sellerName,
    });
  };

  const onOpenSellerProfile = () => {
    navigation.navigate('ShopDetail', {
      shopSlug: parsed.shopSlug,
      shopId: parsed.shopId,
      shopName: parsed.shopName,
      sellerName: parsed.sellerName,
    });
  };

  useEffect(() => {
    if (resolvedImages.length < 2) return;
    const timer = setInterval(() => {
      setImageIndex((prev) => {
        const next = (prev + 1) % resolvedImages.length;
        heroListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 3600);
    return () => clearInterval(timer);
  }, [resolvedImages.length]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 4 }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={GREEN_DEEP} />
        </Pressable>
        <Text style={styles.headerTitle}>Details</Text>
        <View style={styles.topSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={FOREST} />
          <Text style={styles.muted}>Loading product…</Text>
        </View>
      ) : null}

      {isError ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color="#b91c1c" />
          <Text style={styles.errTitle}>Couldn&apos;t load this product</Text>
          <Text style={styles.muted}>{errMsg}</Text>
        </View>
      ) : null}

      {!isLoading && !isError && data ? (
        <View style={styles.content}>
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
            showsVerticalScrollIndicator={false}
          >
          <View style={styles.heroWrap}>
            {resolvedImages.length > 0 ? (
              <>
                <FlatList
                  ref={heroListRef}
                  data={resolvedImages}
                  horizontal
                  pagingEnabled
                  onMomentumScrollEnd={onHeroScrollEnd}
                  keyExtractor={(_, idx) => `hero-${idx}`}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => <Image source={{ uri: item }} style={styles.heroImg} resizeMode="cover" />}
                />
                {resolvedImages.length > 1 ? (
                  <>
                    <Pressable style={[styles.heroNav, styles.heroNavLeft]} onPress={goPrev}>
                      <Ionicons name="chevron-back" size={18} color="#0f172a" />
                    </Pressable>
                    <Pressable style={[styles.heroNav, styles.heroNavRight]} onPress={goNext}>
                      <Ionicons name="chevron-forward" size={18} color="#0f172a" />
                    </Pressable>
                  </>
                ) : null}
              </>
            ) : (
              <View style={[styles.heroImg, styles.heroFallback]}>
                <Ionicons name="image-outline" size={42} color="#9ca3af" />
              </View>
            )}
          </View>

          {resolvedImages.length > 1 ? (
            <View style={styles.dots}>
              {resolvedImages.map((_, idx) => (
                <View key={`dot-${idx}`} style={[styles.dot, idx === imageIndex && styles.dotActive]} />
              ))}
            </View>
          ) : null}

          <View style={styles.body}>
            <View style={styles.titleRow}>
              <View style={styles.titleCol}>
                <Text style={styles.cat}>{parsed.categoryLabel}</Text>
                <Text style={styles.title} numberOfLines={2}>
                  {parsed.title}
                </Text>
              </View>
              <Pressable style={styles.favBtn} onPress={() => setFav((f) => !f)}>
                <Ionicons name={fav ? 'heart' : 'heart-outline'} size={20} color="#ef4444" />
              </Pressable>
            </View>

            <View style={styles.sellerBlock}>
              <View style={styles.sellerIdentityRow}>
                <View style={styles.storeAvatar}>
                  {sellerAvatarUri ? (
                    <Image source={{ uri: sellerAvatarUri }} style={styles.storeAvatarImage} resizeMode="cover" />
                  ) : (
                    <Ionicons name="person" size={22} color="#9ca3af" />
                  )}
                </View>
                <Pressable style={styles.storeMeta} onPress={onOpenSellerProfile}>
                  <View style={styles.storeNameRow}>
                    <Text style={styles.storeName} numberOfLines={1}>
                      {parsed.sellerName}
                    </Text>
                    <Ionicons name="checkmark-circle" size={14} color={GREEN_DEEP} />
                  </View>
                  <Text style={styles.storeSub} numberOfLines={2}>
                    {parsed.shopName}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.sellerActionsRow}>
                <Pressable
                  style={[styles.followBtn, styles.sellerActionBtn]}
                  onPress={() =>
                    setFollowing((v) => {
                      const next = !v;
                      showToast(next ? 'You are now following this seller' : 'You unfollowed this seller', 'success');
                      return next;
                    })
                  }
                >
                  <Ionicons name={following ? 'checkmark' : 'add'} size={14} color="#ffffff" />
                  <Text style={styles.followText}>{following ? 'Following' : 'Follow'}</Text>
                </Pressable>
                <Pressable style={[styles.messageBtn, styles.sellerActionBtn]} onPress={onMessageSeller}>
                  <Ionicons name="chatbubble-ellipses-outline" size={14} color={FOREST} />
                  <Text style={styles.messageText}>Message</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.descriptionBlock}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.desc}>{parsed.description || 'Description'}</Text>
            </View>

            <View style={styles.qtyRow}>
              <Text style={styles.qtyLabel}>Qty</Text>
              <View style={styles.qtyPill}>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => setQty((q) => Math.max(1, q - 1))}
                  hitSlop={6}
                >
                  <Ionicons name="remove" size={18} color={FOREST} />
                </Pressable>
                <Text style={styles.qtyValue}>{qty}</Text>
                <Pressable style={styles.qtyBtn} onPress={() => setQty((q) => q + 1)} hitSlop={6}>
                  <Ionicons name="add" size={18} color={FOREST} />
                </Pressable>
              </View>
            </View>
          </View>
          </ScrollView>

          <View style={[styles.bottomBar, { bottom: insets.bottom + 10 }]}>
            <View>
              <Text style={styles.totalLabel}>Total Price</Text>
              <Text style={styles.totalValue}>
                {total > 0 ? `₦${total.toLocaleString()}` : parsed.priceLabel}
              </Text>
            </View>
            <Pressable style={styles.addCartBtn} onPress={onAddToCart}>
              <View style={styles.addCartIconWrap}>
                <Ionicons name="basket-outline" size={18} color={FOREST} />
              </View>
              <Text style={styles.addCartText}>Add to Cart</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Modal
        visible={cartModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCartModal((prev) => ({ ...prev, visible: false }))}
      >
        <Pressable style={styles.feedbackBackdrop} onPress={() => setCartModal((prev) => ({ ...prev, visible: false }))}>
          <Pressable style={styles.feedbackCard} onPress={() => null}>
            <View style={[styles.feedbackIcon, cartModal.error ? styles.feedbackIconError : styles.feedbackIconSuccess]}>
              <Ionicons name={cartModal.error ? 'close' : 'checkmark'} size={18} color="#ffffff" />
            </View>
            <Text style={styles.feedbackTitle}>{cartModal.title}</Text>
            <Text style={styles.feedbackMessage}>{cartModal.message}</Text>
            <Pressable style={styles.feedbackBtn} onPress={() => setCartModal((prev) => ({ ...prev, visible: false }))}>
              <Text style={styles.feedbackBtnText}>OK</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MINT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: font.display,
    fontSize: 22,
    letterSpacing: track.display,
    color: '#111827',
  },
  topSpacer: { width: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  muted: {
    fontFamily: font.body,
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  errTitle: {
    fontFamily: font.emphasis,
    fontSize: 17,
    color: '#111827',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 14,
  },
  bodyScroll: {
    flex: 1,
  },
  heroWrap: {
    overflow: 'hidden',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  heroImg: {
    width: W - 28,
    height: W - 44,
    backgroundColor: '#e5e7eb',
  },
  heroFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroNav: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.93)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroNavLeft: { left: 10 },
  heroNavRight: { right: 10 },
  dots: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 99,
    backgroundColor: '#4CAF6680',
  },
  dotActive: {
    width: 30,
    backgroundColor: GREEN_DEEP,
  },
  body: {
    marginTop: 10,
    paddingHorizontal: 8,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleCol: { flex: 1, minWidth: 0 },
  cat: {
    fontFamily: font.emphasis,
    fontSize: 18,
    color: '#111827',
    letterSpacing: track.ui,
  },
  title: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.15),
    letterSpacing: track.title,
    color: '#111827',
    marginTop: 2,
  },
  favBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  sellerBlock: {
    marginTop: 12,
    flexDirection: 'column',
    gap: 10,
  },
  sellerIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sellerActionsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    width: '100%',
  },
  sellerActionBtn: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  storeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 14,
  },
  storeMeta: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  storeName: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
  },
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storeSub: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: GREEN,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  followText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#ffffff',
  },
  messageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  messageText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: FOREST,
  },
  qtyLabel: {
    fontFamily: font.emphasis,
    fontSize: 18,
    color: '#111827',
    letterSpacing: track.ui,
  },
  descriptionBlock: {
    marginTop: 14,
    width: '100%',
  },
  sectionTitle: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.15),
    color: '#111827',
    letterSpacing: track.title,
  },
  desc: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14, 1.45),
    letterSpacing: track.body,
    color: '#374151',
    marginTop: 4,
  },
  qtyRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qtyPill: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: FOREST,
    borderWidth: 2,
    borderColor: '#0b1f13',
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 8,
  },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN,
  },
  qtyValue: {
    fontFamily: font.emphasis,
    fontSize: 20,
    color: '#ffffff',
    minWidth: 20,
    textAlign: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalLabel: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
  },
  totalValue: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.05),
    color: '#111827',
    marginTop: 2,
  },
  addCartBtn: {
    flex: 1,
    minHeight: 60,
    borderRadius: 999,
    backgroundColor: GREEN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  addCartIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  addCartText: {
    fontFamily: font.display,
    fontSize: 20,
    lineHeight: lh(20, 1.1),
    color: '#e6f7e6',
    letterSpacing: track.ui,
  },
  feedbackBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  feedbackCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  feedbackIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  feedbackIconSuccess: {
    backgroundColor: '#15803d',
  },
  feedbackIconError: {
    backgroundColor: '#b91c1c',
  },
  feedbackTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    color: '#111827',
    textAlign: 'center',
  },
  feedbackMessage: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13, 1.35),
    letterSpacing: track.body,
    color: '#4b5563',
    textAlign: 'center',
    marginTop: 6,
  },
  feedbackBtn: {
    marginTop: 14,
    minWidth: 96,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  feedbackBtnText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#ffffff',
  },
});
