import React, { useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FeedProduct } from '@api/marketplaceTypes';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { formatFeedProductPrice } from '@lib/productPrice';
import {
  buildCartPayload,
  buildProductChoices,
  hasActiveVariants,
  type CartPayload,
} from '@lib/marketplaceCard';
import { DigitText } from '@components/DigitText';
import { font, lh, track } from '@theme/typography';

const FOREST = '#1B3022';
const MINT_SOFT = '#c8e6c9';

type Props = {
  product: FeedProduct;
  width: number;
  favorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onPress?: (product: FeedProduct) => void;
  onAddToCart?: (payload: CartPayload, product: FeedProduct) => void;
  onMessageSeller?: (product: FeedProduct) => void;
  onPressSeller?: (product: FeedProduct) => void;
};

function categoryLabel(p: FeedProduct): string {
  const c = p.category;
  if (typeof c === 'string' && c.trim()) return c.trim();
  if (c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim()) return c.name.trim();
  return 'General';
}

export function MarketplaceProductCard({
  product,
  width,
  favorite,
  onToggleFavorite,
  onPress,
  onAddToCart,
  onMessageSeller,
  onPressSeller,
}: Props) {
  const [imgErr, setImgErr] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const imageOpacity = useRef(new Animated.Value(1)).current;
  const gallery = (product.images ?? []).map((img) => resolveMediaUrl(img)).filter(Boolean) as string[];
  const uri = gallery[imageIndex] || null;
  const id = product._id || product.id || product.slug || '';
  const hasV = hasActiveVariants(product);
  const choices = buildProductChoices(product);
  const sellerName = product.shop?.shopName || (typeof product.seller === 'object' ? product.seller?.fullName : '') || 'Seller';
  const showImageNav = gallery.length > 1;

  const transitionToImage = (nextIndex: number) => {
    Animated.timing(imageOpacity, {
      toValue: 0,
      duration: 170,
      useNativeDriver: true,
    }).start(() => {
      setImageIndex(nextIndex);
      Animated.timing(imageOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }).start();
    });
  };
  const goPrevImage = () => transitionToImage((imageIndex - 1 + gallery.length) % gallery.length);
  const goNextImage = () => transitionToImage((imageIndex + 1) % gallery.length);

  const handleAdd = (choiceKey?: string) => {
    const chosen = choiceKey ? choices.find((c) => c.key === choiceKey) : choices[0];
    if (!chosen || chosen.stock <= 0) return;
    onAddToCart?.(buildCartPayload(product, chosen), product);
    setShowOptions(false);
  };

  return (
    <View style={[styles.card, { width }]}>
      <Pressable
        onPress={() => onPress?.(product)}
        style={({ pressed }) => [styles.imageWrap, pressed && styles.pressed]}
      >
        {uri && !imgErr ? (
          <Animated.Image
            source={{ uri }}
            style={[styles.image, { opacity: imageOpacity }]}
            resizeMode="cover"
            onError={() => setImgErr(true)}
          />
        ) : (
          <View style={[styles.image, styles.imageFallback]}>
            <Ionicons name="image-outline" size={32} color="#9ca3af" />
          </View>
        )}
        {product.shop?.isVerified ? (
          <View style={styles.badge}>
            <Ionicons name="checkmark-circle" size={12} color="#ffffff" />
            <Text style={styles.badgeText}>Verified</Text>
          </View>
        ) : null}
        <Pressable
          style={styles.heartBtn}
          onPress={() => id && onToggleFavorite?.(id)}
          hitSlop={8}
          accessibilityLabel="Wishlist"
        >
          <Ionicons
            name={favorite ? 'heart' : 'heart-outline'}
            size={20}
            color={favorite ? '#dc2626' : '#6b7280'}
          />
        </Pressable>
        {showImageNav ? (
          <>
            <Pressable style={[styles.imageNav, styles.imageNavLeft]} onPress={goPrevImage} hitSlop={8}>
              <Ionicons name="chevron-back" size={16} color="#111827" />
            </Pressable>
            <Pressable style={[styles.imageNav, styles.imageNavRight]} onPress={goNextImage} hitSlop={8}>
              <Ionicons name="chevron-forward" size={16} color="#111827" />
            </Pressable>
            <View style={styles.imageDots}>
              {gallery.map((_, idx) => (
                <View key={`dot-${idx}`} style={[styles.imageDot, idx === imageIndex && styles.imageDotActive]} />
              ))}
            </View>
          </>
        ) : null}
      </Pressable>

      <Pressable onPress={() => onPress?.(product)} disabled={!onPress}>
        <Text style={styles.title} numberOfLines={2}>
          {product.title}
        </Text>
        <Text style={styles.cat} numberOfLines={1}>
          {categoryLabel(product)}
        </Text>
        <View style={styles.sellerInlineRow}>
          <Pressable style={styles.sellerInlineNameWrap} onPress={() => onPressSeller?.(product)} hitSlop={6}>
            <Text style={styles.sellerInlineName} numberOfLines={1}>
              {sellerName}
            </Text>
          </Pressable>
          <Pressable style={styles.sellerInlineChat} onPress={() => onMessageSeller?.(product)} hitSlop={8}>
            <Ionicons name="chatbubble-ellipses-outline" size={12} color={FOREST} />
          </Pressable>
        </View>
      </Pressable>

      {favorite ? (
        <View style={styles.sellerPanel}>
          <View style={styles.sellerMeta}>
            <Text style={styles.sellerLabel}>Seller</Text>
            <Text style={styles.sellerName} numberOfLines={1}>
              {sellerName}
            </Text>
          </View>
          <Pressable style={styles.messageBtn} onPress={() => onMessageSeller?.(product)}>
            <Ionicons name="chatbubble-ellipses-outline" size={14} color={FOREST} />
            <Text style={styles.messageBtnText}>Message</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        style={({ pressed }) => [styles.priceRow, pressed && styles.pressed]}
        onPress={() => (hasV ? setShowOptions(true) : onPress?.(product))}
      >
        <View style={styles.priceCol}>
          <DigitText style={styles.priceText} numberOfLines={1}>
            {formatFeedProductPrice(product)}
          </DigitText>
          {hasV ? (
            <Pressable onPress={() => setShowOptions(true)} hitSlop={6} style={styles.optionsHintWrap}>
              <Text style={styles.optionsHint} numberOfLines={1}>
                Options
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => (hasV ? setShowOptions(true) : handleAdd())}
          style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
        >
          <Text style={styles.addBtnText}>{hasV ? 'Options' : 'Add'}</Text>
        </Pressable>
      </Pressable>

      <Modal
        visible={showOptions}
        transparent
        animationType="slide"
        onRequestClose={() => setShowOptions(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowOptions(false)}>
          <Pressable style={styles.sheet} onPress={() => null}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                Choose an option
              </Text>
              <Pressable hitSlop={8} onPress={() => setShowOptions(false)}>
                <Ionicons name="close" size={20} color="#374151" />
              </Pressable>
            </View>
            {choices.map((choice) => {
              const disabled = choice.stock <= 0;
              return (
                <Pressable
                  key={choice.key}
                  style={[styles.choiceRow, disabled && styles.choiceRowDisabled]}
                  onPress={() => handleAdd(choice.key)}
                  disabled={disabled}
                >
                  {choice.image ? <Image source={{ uri: choice.image }} style={styles.choiceImage} /> : null}
                  <View style={styles.choiceMeta}>
                    <Text style={styles.choiceName} numberOfLines={1}>
                      {choice.label}
                    </Text>
                    <DigitText style={styles.choicePrice}>{`₦${Math.round(choice.price).toLocaleString()}`}</DigitText>
                  </View>
                  <Text style={[styles.choiceStock, disabled && styles.choiceStockDisabled]}>
                    {disabled ? 'Out of stock' : `Stock: ${choice.stock}`}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  imageWrap: {
    aspectRatio: 0.92,
    minHeight: 132,
    borderRadius: 16,
    marginBottom: 10,
    overflow: 'hidden',
    backgroundColor: '#e5e7eb',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.94 },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: FOREST,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: font.emphasis,
    fontSize: 10,
    letterSpacing: track.tight,
    color: '#ffffff',
  },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageNav: {
    position: 'absolute',
    top: '50%',
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageNavLeft: {
    left: 8,
  },
  imageNavRight: {
    right: 8,
  },
  imageDots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
  imageDot: {
    width: 5,
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  imageDotActive: {
    width: 14,
    backgroundColor: '#ffffff',
  },
  title: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: track.body,
    color: '#111827',
    marginBottom: 4,
  },
  cat: {
    fontFamily: font.body,
    fontSize: 11,
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 6,
  },
  sellerInlineRow: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sellerInlineName: {
    fontFamily: font.body,
    fontSize: 10,
    color: '#4b5563',
    letterSpacing: track.body,
  },
  sellerInlineNameWrap: {
    flex: 1,
    minWidth: 0,
  },
  sellerInlineChat: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#d1fae5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerPanel: {
    gap: 6,
    marginBottom: 8,
    backgroundColor: '#f8faf8',
    borderWidth: 1,
    borderColor: '#d7ead8',
    borderRadius: 12,
    padding: 8,
  },
  sellerMeta: {
    minWidth: 0,
  },
  sellerLabel: {
    fontFamily: font.body,
    fontSize: 10,
    color: '#6b7280',
  },
  sellerName: {
    fontFamily: font.emphasis,
    fontSize: 12,
    color: '#111827',
    letterSpacing: track.ui,
    marginTop: 1,
  },
  messageBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: MINT_SOFT,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  messageBtnText: {
    fontFamily: font.emphasis,
    fontSize: 11,
    color: FOREST,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  priceCol: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#b9ddb9',
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#90bf90',
  },
  priceText: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.tight,
    color: '#0f2216',
  },
  optionsHint: {
    fontFamily: font.body,
    fontSize: 10,
    color: '#4b5563',
    marginTop: 2,
  },
  optionsHintWrap: {
    alignSelf: 'flex-start',
  },
  addBtn: {
    minHeight: 36,
    minWidth: 64,
    borderRadius: 18,
    backgroundColor: FOREST,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  addBtnText: {
    fontFamily: font.emphasis,
    fontSize: 11,
    letterSpacing: track.ui,
    color: '#ffffff',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.32)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 22,
    gap: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sheetTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  choiceRowDisabled: {
    opacity: 0.55,
  },
  choiceImage: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#e5e7eb',
  },
  choiceMeta: {
    flex: 1,
    minWidth: 0,
  },
  choiceName: {
    fontFamily: font.emphasis,
    fontSize: 13,
    letterSpacing: track.ui,
    color: '#111827',
  },
  choicePrice: {
    fontFamily: font.emphasis,
    fontSize: 12,
    color: FOREST,
    marginTop: 2,
  },
  choiceStock: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#4b5563',
  },
  choiceStockDisabled: {
    color: '#991b1b',
  },
});
