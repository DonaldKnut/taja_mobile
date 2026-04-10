import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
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
  TextInput,
  View,
} from 'react-native';
import { openSettings } from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BuyerTabParamList, MainStackParamList } from '@navigation/types';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { useHomeDeliveryLocation } from '@hooks/useHomeDeliveryLocation';
import { useDebouncedValue } from '@hooks/useDebouncedValue';
import { useMarketplaceFeed } from '@hooks/useMarketplaceFeed';
import { getProfilePhotoUri } from '@lib/profilePhotoStorage';
import { MarketplaceFeedSection } from '@components/marketplace/MarketplaceFeedSection';
import type { FeedProduct } from '@api/marketplaceTypes';
import { addToCart, getCart } from '@api/cart';
import { getMyShop } from '@api/shops';
import {
  clearAllNotifications,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@api/notifications';
import type { CartPayload } from '@lib/marketplaceCard';
import { SheetHeader } from '@components/common/SheetHeader';
import { font, lh, track } from '@theme/typography';

const { width: SCREEN_W } = Dimensions.get('window');
const H_PAD = 16;
const GAP = 12;
const CARD_W = (SCREEN_W - H_PAD * 2 - GAP) / 2;

/** Design palette (homepage mock) */
const BG = '#F8F9F8';
const FOREST = '#1B3022';
const SAGE = '#A3C5A3';
const MINT = '#76B976';
const MINT_SOFT = '#c8e6c9';
const HERO_STACK_IMAGES = [
  require('../../../assets/Vaseline_Intensive_Care_Body_Lotion__17-removebg-preview.png'),
  require('../../../assets/download__19_-removebg-preview.png'),
  require('../../../assets/creame-removebg-preview.png'),
];
const LOGISTICS_STACK_IMAGES = [
  require('../../../assets/driver-removebg-preview.png'),
  require('../../../assets/taja-rider-removebg-preview.png'),
];
const FRESH_PICKS_STACK_IMAGES = [
  require('../../../assets/Download_free_png_of_PNG_Excited_woman_using_laptop_joyfully_by_Minty_about_woman_bean_bag__woman_laptop__laptop__bean_bag_png__and_laptop_bag_png_15280036-removebg-preview.png'),
  require('../../../assets/Fruit_And_Vegetable_Basket_PNG_Images___PSD_Free_Download_-_Pikbest-removebg-preview.png'),
];

const BANNER_SLIDES = [
  {
    id: '1',
    badge: 'Limited Offer',
    title: 'First Purchase Enjoy a Special Offer',
    cta: 'Shop Now',
  },
  {
    id: '2',
    badge: 'New season',
    title: 'Fresh picks from trusted local sellers',
    cta: 'Explore',
  },
  {
    id: '3',
    badge: 'Taja logistics',
    title: 'Fast rider dispatch and secure doorstep delivery',
    cta: 'Track delivery',
  },
];

/** Category chips before the first successful API response. */
const FALLBACK_CATEGORIES = ['Fashion', 'Electronics', 'Food', 'Home', 'Beauty'];

/** Full name in the fixed header (not abbreviated). */
function headerTitleName(user: { fullName?: string; email: string } | null) {
  if (!user) return 'Member';
  if (user.fullName?.trim()) return user.fullName.trim();
  return user.email.split('@')[0];
}

function avatarInitial(user: { fullName?: string; email: string } | null) {
  if (!user) return 'T';
  if (user.fullName?.trim()) return user.fullName.trim().charAt(0).toUpperCase();
  return (user.email.charAt(0) || 'T').toUpperCase();
}

function timeAgoLabel(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return d.toLocaleDateString();
}

function BannerImageStack({ images }: { images: number[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const progress = React.useRef(new Animated.Value(0)).current;
  const nextIndex = (activeIndex + 1) % images.length;

  useEffect(() => {
    if (images.length < 2) return;
    const timer = setInterval(() => {
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }).start(() => {
        setActiveIndex((idx) => (idx + 1) % images.length);
      });
    }, 4600);
    return () => clearInterval(timer);
  }, [images, progress]);

  const currentOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const currentTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -14],
  });
  const nextOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const nextTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  return (
    <View style={styles.bannerVisual}>
      <Animated.Image
        source={images[activeIndex]}
        resizeMode="contain"
        style={[
          styles.stackImage,
          {
            opacity: currentOpacity,
            transform: [{ translateX: currentTranslateX }],
          },
        ]}
      />
      <Animated.Image
        source={images[nextIndex]}
        resizeMode="contain"
        style={[
          styles.stackImage,
          {
            opacity: nextOpacity,
            transform: [{ translateX: nextTranslateX }],
          },
        ]}
      />
    </View>
  );
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp<BuyerTabParamList>>();
  const parentNav = navigation.getParent<NativeStackNavigationProp<MainStackParamList>>();
  const queryClient = useQueryClient();
  const { user, tokens } = useAuth();
  const { showToast } = useToast();
  const { locationLabel, busy: locBusy, resolveFromDevice } = useHomeDeliveryLocation();
  const [localPhotoUri, setLocalPhotoUri] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [cartCount, setCartCount] = useState(0);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | undefined>(undefined);
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | undefined>(undefined);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeShopKey, setActiveShopKey] = useState<string | undefined>(undefined);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [hasShop, setHasShop] = useState(false);
  const [shopChecked, setShopChecked] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationsTab, setNotificationsTab] = useState<'all' | 'unread'>('all');
  const [cartModal, setCartModal] = useState<{ visible: boolean; title: string; message: string; error?: boolean }>(
    { visible: false, title: '', message: '', error: false },
  );
  const debouncedSearch = useDebouncedValue(search, 400);
  const feedCategory = activeCategory === 'All' ? undefined : activeCategory;

  const {
    data: feedData,
    isLoading: feedLoading,
    isError: feedError,
    error: feedErr,
    refetch: refetchFeed,
  } = useMarketplaceFeed({
    category: feedCategory,
    search: debouncedSearch,
    shop: activeShopKey,
    minPrice: appliedMinPrice,
    maxPrice: appliedMaxPrice,
    verifiedOnly,
    limit: 50,
  });

  const notificationsQ = useQuery({
    queryKey: ['notifications', tokens?.accessToken],
    queryFn: () => getNotifications({ page: 1, limit: 20, accessToken: tokens?.accessToken }),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 30000,
  });

  const notifications = notificationsQ.data?.notifications ?? [];
  const unreadCount = notificationsQ.data?.unreadCount ?? 0;
  const filteredNotifications = notificationsTab === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const getNotificationIcon = useCallback((n: AppNotification) => {
    switch (n.type) {
      case 'order':
        return 'receipt-outline';
      case 'message':
      case 'chat':
        return 'chatbubble-ellipses-outline';
      case 'payment':
        return 'card-outline';
      case 'promotion':
        return 'pricetag-outline';
      case 'review':
        return 'star-outline';
      case 'shop':
        return 'storefront-outline';
      case 'system':
      default:
        return 'notifications-outline';
    }
  }, []);

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => markNotificationRead(id, true, tokens?.accessToken),
    onSuccess: async () => {
      await notificationsQ.refetch();
    },
  });

  const openNotification = useCallback(
    (item: AppNotification) => {
      if (!item.read) void markReadMutation.mutate(item._id);
      const target = item.link || item.actionUrl || '';
      const normalized = target.toLowerCase();
      const sellerOrdersTarget = user?.role === 'seller' && normalized.includes('/dashboard/orders');
      if (normalized.includes('/seller/orders') || normalized.includes('/orders') || sellerOrdersTarget) {
        navigation.navigate('Orders');
        setShowNotifications(false);
        return;
      }
      if (normalized.includes('/chat') || normalized.includes('/messages')) {
        parentNav?.navigate('Chat');
        setShowNotifications(false);
        return;
      }
      if (normalized.includes('/shop')) {
        navigation.navigate('Marketplace');
        setShowNotifications(false);
      }
    },
    [markReadMutation, navigation, parentNav, user?.role],
  );
  const deleteNotificationMutation = useMutation({
    mutationFn: async (id: string) => deleteNotification(id, tokens?.accessToken),
    onSuccess: async () => {
      await notificationsQ.refetch();
      showToast('Notification removed', 'success');
    },
  });
  const markAllReadMutation = useMutation({
    mutationFn: async () => markAllNotificationsRead(tokens?.accessToken),
    onSuccess: async (updated) => {
      await notificationsQ.refetch();
      showToast(updated > 0 ? 'All notifications marked as read' : 'No unread notifications', 'success');
    },
  });
  const clearAllMutation = useMutation({
    mutationFn: async () => clearAllNotifications(tokens?.accessToken),
    onSuccess: async (deleted) => {
      await notificationsQ.refetch();
      showToast(deleted > 0 ? 'All notifications cleared' : 'No notifications to clear', 'success');
    },
  });

  const categoryChips = useMemo(() => {
    const fromApi =
      feedData?.categories?.filter((c) => typeof c === 'string' && c.trim().length > 0) ?? [];
    if (fromApi.length > 0) return ['All', ...fromApi];
    return ['All', ...FALLBACK_CATEGORIES];
  }, [feedData?.categories]);

  useEffect(() => {
    if (!categoryChips.includes(activeCategory)) {
      setActiveCategory('All');
    }
  }, [categoryChips, activeCategory]);

  const bannerListRef = React.useRef<FlatList<(typeof BANNER_SLIDES)[number]> | null>(null);

  const onProductPress = useCallback(
    (p: FeedProduct) => {
      if (p.slug) {
        parentNav?.navigate('ProductDetail', { slug: p.slug });
      } else if (p._id) {
        parentNav?.navigate('ProductDetail', { productId: p._id });
      }
    },
    [parentNav],
  );

  const onBannerScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const w = e.nativeEvent.layoutMeasurement.width;
    setBannerIndex(Math.round(x / w));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setBannerIndex((prev) => {
        const next = (prev + 1) % BANNER_SLIDES.length;
        bannerListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 7600);
    return () => clearInterval(timer);
  }, []);

  const toggleFav = (id: string) => {
    setFavorites((f) => ({ ...f, [id]: !f[id] }));
  };

  const onAddToCart = useCallback((payload: CartPayload) => {
    if (!tokens?.accessToken) {
      setCartModal({
        visible: true,
        title: 'Sign in required',
        message: 'Please sign in again to add items to your cart.',
        error: true,
      });
      return;
    }
    void addToCart({
      productId: payload._id,
      quantity: payload.quantity,
      variantId: payload.variantId,
      variantName: payload.variantName,
      accessToken: tokens?.accessToken,
    })
      .then(async (cart) => {
        queryClient.setQueryData(['cart'], cart);
        void queryClient.invalidateQueries({ queryKey: ['cart'] });
        const nextCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
        setCartCount(nextCount);
        setCartModal({
          visible: true,
          title: 'Added to cart',
          message: `${payload.title}${payload.variantName ? ` (${payload.variantName})` : ''}`,
          error: false,
        });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error && err.message.trim().length > 0
          ? err.message
          : 'Please try again in a moment.';
        setCartModal({
          visible: true,
          title: 'Failed to add item',
          message,
          error: true,
        });
      });
  }, [queryClient, tokens?.accessToken]);

  const onMessageSeller = useCallback((product: FeedProduct) => {
    const sellerId =
      typeof product.seller === 'string'
        ? product.seller
        : typeof product.seller === 'object'
          ? product.seller?._id
          : undefined;
    if (!sellerId) {
      Alert.alert('Chat', 'Seller is unavailable for this item.');
      return;
    }
    parentNav?.navigate('Chat', {
      sellerId,
      productId: product._id,
      productTitle: product.title,
      productImage: product.images?.[0],
      shopId: product.shop?._id,
      sellerName:
        product.shop?.shopName ||
        (typeof product.seller === 'object' ? product.seller?.fullName : undefined) ||
        'seller',
    });
  }, [parentNav]);

  const onOpenSellerDetail = useCallback((product: FeedProduct) => {
    const shopSlug = product.shop?.shopSlug || product.shopSlug;
    const shopId = product.shop?._id;
    const sellerName =
      typeof product.seller === 'object' ? product.seller?.fullName : undefined;
    const shopName = product.shop?.shopName;
    if (!shopSlug && !shopId) {
      Alert.alert('Seller', 'Seller profile is unavailable for this item.');
      return;
    }
    parentNav?.navigate('ShopDetail', {
      shopSlug,
      shopId,
      shopName,
      sellerName,
    });
  }, [parentNav]);

  useFocusEffect(
    useCallback(() => {
      void getProfilePhotoUri().then(setLocalPhotoUri);
      void getCart(tokens?.accessToken)
        .then((cart) => {
          const nextCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
          setCartCount(nextCount);
        })
        .catch(() => null);
      if (user?.role === 'seller' && user.kyc?.status === 'approved') {
        void getMyShop()
          .then((shop) => {
            setHasShop(Boolean(shop));
            setShopChecked(true);
          })
          .catch(() => {
            setHasShop(false);
            setShopChecked(true);
          });
      } else {
        setHasShop(false);
        setShopChecked(true);
      }
    }, [tokens?.accessToken, user?.role, user?.kyc?.status]),
  );

  const openProfile = useCallback(() => {
    parentNav?.navigate('Profile');
  }, [parentNav]);

  const openCart = useCallback(() => {
    parentNav?.navigate('Cart');
  }, [parentNav]);

  const serverAvatar = user?.avatar?.trim().startsWith('http') ? user.avatar.trim() : null;
  const headerPhotoUri = serverAvatar || localPhotoUri;

  const onLocationPress = useCallback(async () => {
    const r = await resolveFromDevice();
    if (r === 'denied') {
      Alert.alert(
        'Location',
        'Allow location so we can show your area on the home screen. You can turn it on in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => void openSettings() },
        ],
      );
    } else if (r === 'error') {
      Alert.alert('Location', "We couldn't read your location. Check GPS and try again.");
    }
  }, [resolveFromDevice]);

  const tabBarClearance = 112 + insets.bottom;
  const hasActiveFilters = verifiedOnly || appliedMinPrice != null || appliedMaxPrice != null;

  const applyFilters = useCallback(() => {
    const parseNum = (v: string): number | undefined => {
      const n = Number(v.replace(/,/g, '').trim());
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    const minParsed = parseNum(minPriceInput);
    const maxParsed = parseNum(maxPriceInput);

    if (minParsed != null && maxParsed != null && minParsed > maxParsed) {
      Alert.alert('Invalid range', 'Minimum price cannot be greater than maximum price.');
      return;
    }
    setAppliedMinPrice(minParsed);
    setAppliedMaxPrice(maxParsed);
    setShowFilterModal(false);
  }, [minPriceInput, maxPriceInput]);

  const clearFilters = useCallback(() => {
    setVerifiedOnly(false);
    setAppliedMinPrice(undefined);
    setAppliedMaxPrice(undefined);
    setMinPriceInput('');
    setMaxPriceInput('');
    setShowFilterModal(false);
  }, []);

  return (
    <View style={styles.root}>
      <View style={[styles.headerFixed, { paddingTop: insets.top }]}>
        <View style={styles.headerInner}>
          <View style={styles.headerLeft}>
            <Pressable onPress={openProfile} hitSlop={8} accessibilityLabel="Open profile">
              <View style={styles.avatar}>
                {headerPhotoUri ? (
                  <Image source={{ uri: headerPhotoUri }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarLetter}>{avatarInitial(user)}</Text>
                )}
              </View>
            </Pressable>
            <View style={styles.headerTextCol}>
              <Pressable onPress={openProfile} hitSlop={{ top: 4, bottom: 2 }}>
                <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">
                  {headerTitleName(user)}
                </Text>
              </Pressable>
              <Pressable
                style={styles.locationRow}
                onPress={() => void onLocationPress()}
                disabled={locBusy}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                accessibilityLabel={locationLabel ? 'Update location' : 'Turn on location'}
              >
                {locBusy ? (
                  <ActivityIndicator size="small" color={FOREST} style={styles.locationSpinner} />
                ) : (
                  <Ionicons
                    name={locationLabel ? 'location' : 'navigate-outline'}
                    size={15}
                    color={locationLabel ? MINT : '#6b7280'}
                  />
                )}
                <Text
                  style={[styles.userLocation, !locationLabel && styles.userLocationMuted]}
                  numberOfLines={1}
                >
                  {locationLabel ?? 'Turn on location'}
                </Text>
                {!locBusy ? <Ionicons name="chevron-forward" size={14} color="#9ca3af" /> : null}
              </Pressable>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              style={styles.cartBtn}
              hitSlop={12}
              accessibilityLabel="Notifications"
              onPress={() => setShowNotifications(true)}
            >
              <Ionicons name="notifications-outline" size={21} color={FOREST} />
              {unreadCount > 0 ? (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              style={styles.cartBtn}
              hitSlop={12}
              accessibilityLabel="Cart"
              onPress={openCart}
            >
              <Ionicons name="bag-handle-outline" size={22} color={FOREST} />
              {cartCount > 0 ? (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarClearance }]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        {user?.role === 'seller' && user.kyc?.status !== 'approved' ? (
          <Pressable
            style={[styles.sellerNudge, user.kyc?.status === 'pending' && styles.sellerNudgeLocked]}
            disabled={user.kyc?.status === 'pending'}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('KycSubmit' as never);
              }
            }}
          >
            <Ionicons
              name={user.kyc?.status === 'pending' ? 'time-outline' : 'shield-checkmark-outline'}
              size={20}
              color="#92400e"
            />
            <View style={styles.sellerNudgeTextWrap}>
              <Text style={styles.sellerNudgeTitle}>Seller verification</Text>
              <Text style={styles.sellerNudgeSub}>
                {user.kyc?.status === 'pending'
                  ? 'Your documents are being reviewed.'
                  : 'Complete KYC to unlock payouts and full seller tools.'}
              </Text>
            </View>
            {user.kyc?.status === 'pending' ? null : <Ionicons name="chevron-forward" size={18} color="#92400e" />}
          </Pressable>
        ) : null}

        {user?.role === 'seller' && user.kyc?.status === 'approved' ? (
          <Pressable
            style={styles.sellerNudgeMint}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ShopSetup' as never);
              }
            }}
          >
            <Ionicons name="storefront-outline" size={20} color={FOREST} />
            <Text style={styles.sellerNudgeMintText}>Shop setup / edit storefront</Text>
            <Ionicons name="chevron-forward" size={18} color={FOREST} />
          </Pressable>
        ) : null}
        {user?.role === 'seller' && user.kyc?.status === 'approved' && shopChecked && hasShop ? (
          <Pressable
            style={styles.sellerNudgeMint}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ProductCreate' as never);
              }
            }}
          >
            <Ionicons name="add-circle-outline" size={20} color={FOREST} />
            <Text style={styles.sellerNudgeMintText}>Add new product</Text>
            <Ionicons name="chevron-forward" size={18} color={FOREST} />
          </Pressable>
        ) : null}

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={20} color="#4b5563" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="What are you looking for?"
            placeholderTextColor="#6b7280"
            value={search}
            onChangeText={setSearch}
          />
          {search.trim().length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={6} style={styles.clearSearchBtn}>
              <Ionicons name="close-circle" size={18} color="#9ca3af" />
            </Pressable>
          ) : null}
          <View style={styles.searchDivider} />
          <Pressable style={[styles.filterBtn, hasActiveFilters && styles.filterBtnActive]} hitSlop={8} onPress={() => setShowFilterModal(true)}>
            <Ionicons name="options-outline" size={20} color={hasActiveFilters ? '#ffffff' : FOREST} />
          </Pressable>
        </View>
        <Modal
          visible={showFilterModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowFilterModal(false)}
        >
          <Pressable style={styles.filterBackdrop} onPress={() => setShowFilterModal(false)}>
            <Pressable style={styles.filterSheet} onPress={() => null}>
              <View style={styles.filterHeader}>
                <Text style={styles.filterTitle}>Filter products</Text>
                <Pressable hitSlop={8} onPress={() => setShowFilterModal(false)}>
                  <Ionicons name="close" size={22} color="#374151" />
                </Pressable>
              </View>

              <Text style={styles.filterLabel}>Price range</Text>
              <View style={styles.filterRow}>
                <View style={styles.priceInputWrap}>
                  <Text style={styles.pricePrefix}>₦</Text>
                  <TextInput
                    style={styles.priceInput}
                    placeholder="Min"
                    keyboardType="numeric"
                    value={minPriceInput}
                    onChangeText={setMinPriceInput}
                  />
                </View>
                <View style={styles.priceInputWrap}>
                  <Text style={styles.pricePrefix}>₦</Text>
                  <TextInput
                    style={styles.priceInput}
                    placeholder="Max"
                    keyboardType="numeric"
                    value={maxPriceInput}
                    onChangeText={setMaxPriceInput}
                  />
                </View>
              </View>

              <Pressable style={styles.toggleRow} onPress={() => setVerifiedOnly((v) => !v)}>
                <View>
                  <Text style={styles.toggleTitle}>Verified sellers only</Text>
                  <Text style={styles.toggleSub}>Show products from verified shops first.</Text>
                </View>
                <View style={[styles.togglePill, verifiedOnly && styles.togglePillActive]}>
                  <View style={[styles.toggleKnob, verifiedOnly && styles.toggleKnobActive]} />
                </View>
              </Pressable>

              <View style={styles.filterActions}>
                <Pressable style={styles.filterClearBtn} onPress={clearFilters}>
                  <Text style={styles.filterClearText}>Clear</Text>
                </Pressable>
                <Pressable style={styles.filterApplyBtn} onPress={applyFilters}>
                  <Text style={styles.filterApplyText}>Apply filters</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Banner carousel */}
        <View style={styles.bannerWrap}>
          <FlatList
            ref={bannerListRef}
            nestedScrollEnabled
            data={BANNER_SLIDES}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onBannerScroll}
            renderItem={({ item }) => (
              <View style={[styles.bannerSlide, { width: SCREEN_W - H_PAD * 2 }]}>
                <View style={styles.bannerCard}>
                  <View style={styles.bannerBadge}>
                    <Text style={styles.bannerBadgeText}>{item.badge}</Text>
                  </View>
                  <Text style={styles.bannerTitle}>{item.title}</Text>
                  <Pressable style={styles.bannerCta}>
                    <Text style={styles.bannerCtaText}>{item.cta}</Text>
                    <View style={styles.bannerCtaIcon}>
                      <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                    </View>
                  </Pressable>
                  {item.id === '1' ? (
                    <BannerImageStack images={HERO_STACK_IMAGES} />
                  ) : item.id === '2' ? (
                    <BannerImageStack images={FRESH_PICKS_STACK_IMAGES} />
                  ) : item.id === '3' ? (
                    <BannerImageStack images={LOGISTICS_STACK_IMAGES} />
                  ) : (
                    <View style={styles.bannerVisual}>
                      <View style={styles.jar} />
                      <View style={[styles.jar, styles.jarMid]} />
                      <View style={styles.jar} />
                    </View>
                  )}
                </View>
              </View>
            )}
            getItemLayout={(_, index) => ({
              length: SCREEN_W - H_PAD * 2,
              offset: (SCREEN_W - H_PAD * 2) * index,
              index,
            })}
          />
          <View style={styles.dots}>
            {BANNER_SLIDES.map((s, i) => (
              <View
                key={s.id}
                style={[styles.dot, i === bannerIndex ? styles.dotActive : styles.dotIdle]}
              />
            ))}
          </View>
        </View>

        <MarketplaceFeedSection
          cardWidth={CARD_W}
          gap={GAP}
          categoryNames={categoryChips}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          products={feedData?.products ?? []}
          recommendedShops={feedData?.recommendedShops}
          isLoading={feedLoading}
          isError={feedError}
          errorMessage={feedErr instanceof Error ? feedErr.message : undefined}
          favorites={favorites}
          onToggleFavorite={toggleFav}
          onProductPress={onProductPress}
          onAddToCart={onAddToCart}
          onMessageSeller={onMessageSeller}
          onPressSeller={onOpenSellerDetail}
          activeShopKey={activeShopKey}
          onSelectShop={setActiveShopKey}
          onRetry={() => void refetchFeed()}
        />
      </ScrollView>

      <Modal
        visible={showNotifications}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNotifications(false)}
      >
        <Pressable style={styles.notificationsBackdrop} onPress={() => setShowNotifications(false)}>
          <Pressable style={styles.notificationsSheet} onPress={() => null}>
            <SheetHeader title="Notifications" onClose={() => setShowNotifications(false)} />
            <View style={styles.notificationsActions}>
              <View style={styles.notificationsTabs}>
                <Pressable
                  style={[styles.notificationsTabBtn, notificationsTab === 'all' && styles.notificationsTabBtnActive]}
                  onPress={() => setNotificationsTab('all')}
                >
                  <Text style={[styles.notificationsTabText, notificationsTab === 'all' && styles.notificationsTabTextActive]}>All</Text>
                </Pressable>
                <Pressable
                  style={[styles.notificationsTabBtn, notificationsTab === 'unread' && styles.notificationsTabBtnActive]}
                  onPress={() => setNotificationsTab('unread')}
                >
                  <Text style={[styles.notificationsTabText, notificationsTab === 'unread' && styles.notificationsTabTextActive]}>
                    Unread
                  </Text>
                </Pressable>
              </View>
              <Pressable
                style={styles.notificationsActionBtn}
                onPress={() => void markAllReadMutation.mutate()}
                disabled={markAllReadMutation.isPending}
              >
                <Text style={styles.notificationsActionText}>Mark all read</Text>
              </Pressable>
              <Pressable
                style={styles.notificationsActionBtn}
                onPress={() => void clearAllMutation.mutate()}
                disabled={clearAllMutation.isPending}
              >
                <Text style={styles.notificationsActionText}>Clear all</Text>
              </Pressable>
            </View>
            {notificationsQ.isLoading ? <ActivityIndicator style={{ marginTop: 16 }} color={FOREST} /> : null}
            {!notificationsQ.isLoading ? (
              <FlatList
                data={filteredNotifications}
                keyExtractor={(item) => item._id}
                contentContainerStyle={{ paddingBottom: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    style={[styles.notificationRow, !item.read && styles.notificationRowUnread]}
                    onPress={() => openNotification(item)}
                  >
                    <View style={styles.notificationTypeIcon}>
                      <Ionicons name={getNotificationIcon(item)} size={14} color={item.priority === 'urgent' ? '#b91c1c' : '#14532d'} />
                    </View>
                    <View style={styles.notificationTextCol}>
                      <View style={styles.notificationTitleRow}>
                        <Text style={styles.notificationRowTitle} numberOfLines={1}>{item.title}</Text>
                        {item.priority === 'urgent' ? <Text style={styles.notificationUrgentPill}>Urgent</Text> : null}
                      </View>
                      <Text style={styles.notificationRowMessage} numberOfLines={2}>{item.message}</Text>
                      <Text style={styles.notificationRowTime}>{timeAgoLabel(item.createdAt)}</Text>
                    </View>
                    <Pressable hitSlop={8} onPress={() => void deleteNotificationMutation.mutate(item._id)}>
                      <Ionicons name="trash-outline" size={18} color="#9ca3af" />
                    </Pressable>
                  </Pressable>
                )}
                ListEmptyComponent={<Text style={styles.notificationsEmpty}>No notifications yet.</Text>}
              />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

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
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  headerFixed: {
    backgroundColor: '#ffffff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    zIndex: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD,
    paddingTop: 10,
    paddingBottom: 12,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: H_PAD,
    paddingTop: 16,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
    marginRight: 8,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    maxWidth: '100%',
  },
  locationSpinner: {
    marginRight: 2,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarLetter: {
    fontFamily: font.emphasis,
    fontSize: 20,
    lineHeight: 48,
    width: 48,
    color: FOREST,
    letterSpacing: track.ui,
    textAlign: 'center',
  },
  userName: {
    fontFamily: font.display,
    fontSize: 18,
    lineHeight: lh(18, 1.2),
    letterSpacing: track.display,
    color: '#111827',
  },
  userLocation: {
    fontFamily: font.body,
    fontSize: 13,
    letterSpacing: track.body,
    color: FOREST,
    flex: 1,
    minWidth: 0,
  },
  userLocationMuted: {
    color: '#6b7280',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cartBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  cartBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    fontFamily: font.emphasis,
    fontSize: 9,
    color: '#ffffff',
    letterSpacing: track.tight,
  },
  notificationsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  notificationsSheet: {
    maxHeight: '82%',
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  notificationsActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  notificationsTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notificationsTabBtn: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  notificationsTabBtnActive: {
    borderColor: '#86efac',
    backgroundColor: '#dcfce7',
  },
  notificationsTabText: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  notificationsTabTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  notificationsActionBtn: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  notificationsActionText: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginBottom: 8,
  },
  notificationRowUnread: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  notificationTextCol: {
    flex: 1,
    minWidth: 0,
  },
  notificationTypeIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#d1fae5',
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notificationRowTitle: {
    flex: 1,
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#111827',
  },
  notificationUrgentPill: {
    fontFamily: font.emphasis,
    fontSize: 10,
    color: '#b91c1c',
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fee2e2',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  notificationRowMessage: {
    marginTop: 2,
    fontFamily: font.body,
    fontSize: 12,
    color: '#4b5563',
  },
  notificationRowTime: {
    marginTop: 4,
    fontFamily: font.body,
    fontSize: 10,
    color: '#9ca3af',
  },
  notificationsEmpty: {
    marginTop: 20,
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
  },
  sellerNudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fef3c7',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  sellerNudgeLocked: {
    opacity: 0.88,
  },
  sellerNudgeTextWrap: { flex: 1 },
  sellerNudgeTitle: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: '#92400e',
  },
  sellerNudgeSub: {
    fontFamily: font.body,
    fontSize: 12,
    letterSpacing: track.body,
    color: '#a16207',
    marginTop: 2,
  },
  sellerNudgeMint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ecfdf5',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  sellerNudgeMintText: {
    flex: 1,
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: FOREST,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: FOREST,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    paddingLeft: 12,
    marginBottom: 20,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: font.emphasis,
    fontSize: 15,
    letterSpacing: track.ui,
    color: '#111827',
    paddingVertical: 14,
  },
  clearSearchBtn: {
    marginRight: 8,
  },
  searchDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#d1d5db',
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterBtnActive: {
    backgroundColor: FOREST,
    borderRadius: 999,
    marginRight: 6,
  },
  filterBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'flex-end',
  },
  filterSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 12,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterTitle: {
    fontFamily: font.display,
    fontSize: 20,
    letterSpacing: track.display,
    color: '#111827',
  },
  filterLabel: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#374151',
    letterSpacing: track.ui,
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  priceInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    backgroundColor: '#f9fafb',
    paddingHorizontal: 10,
  },
  pricePrefix: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#4b5563',
    marginRight: 4,
  },
  priceInput: {
    flex: 1,
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    paddingVertical: 11,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  toggleTitle: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#111827',
    letterSpacing: track.ui,
  },
  toggleSub: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  togglePill: {
    width: 44,
    height: 26,
    borderRadius: 999,
    backgroundColor: '#d1d5db',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  togglePillActive: {
    backgroundColor: '#14532d',
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
  toggleKnobActive: {
    alignSelf: 'flex-end',
  },
  filterActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  filterClearBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterClearText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#374151',
  },
  filterApplyBtn: {
    flex: 1.4,
    backgroundColor: FOREST,
    borderRadius: 999,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterApplyText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#ffffff',
    letterSpacing: track.ui,
  },
  bannerWrap: {
    marginBottom: 8,
  },
  bannerSlide: {
    paddingRight: 0,
  },
  bannerCard: {
    backgroundColor: SAGE,
    borderRadius: 20,
    padding: 20,
    minHeight: 168,
    overflow: 'hidden',
  },
  bannerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: FOREST,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 10,
  },
  bannerBadgeText: {
    fontFamily: font.emphasis,
    fontSize: 11,
    letterSpacing: track.tight,
    color: '#ffffff',
  },
  bannerTitle: {
    fontFamily: font.display,
    fontSize: 20,
    lineHeight: lh(20, 1.25),
    letterSpacing: track.display,
    color: FOREST,
    maxWidth: '68%',
    marginBottom: 14,
  },
  bannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: MINT_SOFT,
    borderRadius: 999,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 6,
    gap: 8,
  },
  bannerCtaText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: FOREST,
  },
  bannerCtaIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FOREST,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerVisual: {
    position: 'absolute',
    right: -2,
    bottom: -6,
    width: 156,
    height: 160,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  stackImage: {
    position: 'absolute',
    width: 150,
    height: 156,
  },
  jar: {
    width: 36,
    height: 44,
    borderRadius: 10,
    backgroundColor: MINT,
    opacity: 0.95,
  },
  jarMid: {
    height: 52,
    width: 40,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    backgroundColor: FOREST,
    opacity: 0.35,
  },
  dotIdle: {
    width: 8,
  },
  dotActive: {
    width: 22,
    opacity: 1,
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
