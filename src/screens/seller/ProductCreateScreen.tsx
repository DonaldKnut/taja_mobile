import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { getMyShop } from '@api/shops';
import {
  createProduct,
  getSellerCategories,
  uploadAsset,
  type ProductCondition,
  type ProductVariantPayload,
  type SellerCategory,
} from '@api/seller';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { API_BASE_URL } from '@config/env';
import { font, lh, track } from '@theme/typography';

type Props = NativeStackScreenProps<MainStackParamList, 'ProductCreate'>;

const MAX_IMAGES = 8;
const FOREST = '#14532d';
const MINT_BG = '#ecfdf5';
const BORDER = '#d1d5db';

const STEPS = ['Details', 'Price & stock', 'Logistics', 'Photos & publish'] as const;

const PRODUCT_CONDITIONS: { value: ProductCondition; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'like-new', label: 'Like new' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
];

const PROCESSING_TIMES: { value: string; label: string }[] = [
  { value: '1-2-days', label: '1–2 business days' },
  { value: '3-5-days', label: '3–5 business days' },
  { value: '1-week', label: '1 week' },
  { value: '2-weeks', label: '2 weeks' },
];

type CategoryRow = SellerCategory & { depth: number };

function flattenSellerCategories(nodes: SellerCategory[]): CategoryRow[] {
  const out: CategoryRow[] = [];
  const walk = (list: SellerCategory[], depth: number) => {
    for (const n of list) {
      const { subcategories, ...rest } = n;
      out.push({ ...rest, depth });
      if (Array.isArray(subcategories) && subcategories.length > 0) {
        walk(subcategories, depth + 1);
      }
    }
  };
  walk(nodes, 0);
  return out;
}

function IconTextField({
  icon,
  style,
  ...props
}: { icon: keyof typeof Ionicons.glyphMap } & TextInputProps) {
  return (
    <View style={styles.iconFieldWrap}>
      <Ionicons name={icon} size={18} color="#6b7280" style={styles.iconFieldIcon} />
      <TextInput
        style={[styles.iconFieldInput, style]}
        placeholderTextColor="#9ca3af"
        {...props}
      />
    </View>
  );
}

function IconMultilineField({
  icon,
  ...props
}: { icon: keyof typeof Ionicons.glyphMap } & TextInputProps) {
  return (
    <View style={[styles.iconFieldWrap, styles.iconFieldWrapMultiline]}>
      <Ionicons name={icon} size={18} color="#6b7280" style={[styles.iconFieldIcon, styles.iconFieldIconTop]} />
      <TextInput
        style={[styles.iconFieldInput, styles.iconFieldInputMultiline]}
        placeholderTextColor="#9ca3af"
        multiline
        textAlignVertical="top"
        {...props}
      />
    </View>
  );
}

function ToggleRow({
  icon,
  label,
  sub,
  value,
  onValueChange,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Ionicons name={icon} size={20} color="#6b7280" />
      <View style={styles.toggleTextCol}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {sub ? <Text style={styles.toggleSub}>{sub}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#e5e7eb', true: '#86efac' }}
        thumbColor={value ? FOREST : '#f4f4f5'}
      />
    </View>
  );
}

type CategoryModalProps = {
  visible: boolean;
  onClose: () => void;
  rows: CategoryRow[];
  selectedId: string;
  onSelect: (id: string) => void;
};

function CategorySearchModal({ visible, onClose, rows, selectedId, onSelect }: CategoryModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const name = (r.name || '').toLowerCase();
      const slug = (r.slug || '').toLowerCase();
      return name.includes(q) || slug.includes(q);
    });
  }, [rows, query]);

  const renderItem = useCallback(
    ({ item }: { item: CategoryRow }) => {
      const selected = item._id === selectedId;
      return (
        <Pressable
          style={({ pressed }) => [
            styles.catRow,
            { paddingLeft: 16 + item.depth * 14 },
            selected && styles.catRowSelected,
            pressed && styles.catRowPressed,
          ]}
          onPress={() => {
            onSelect(item._id);
            onClose();
          }}
        >
          <Ionicons
            name={item.depth > 0 ? 'return-down-forward' : 'folder-outline'}
            size={18}
            color={selected ? FOREST : '#6b7280'}
            style={styles.catRowIcon}
          />
          <Text style={[styles.catRowName, selected && styles.catRowNameSelected]} numberOfLines={2}>
            {item.name}
          </Text>
          {selected ? <Ionicons name="checkmark-circle" size={20} color={FOREST} /> : null}
        </Pressable>
      );
    },
    [onClose, onSelect, selectedId],
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StatusBar style="dark" />
        <View style={[styles.modalHeader, { paddingTop: Math.max(insets.top, 12) }]}>
          <Text style={styles.modalTitle}>Choose category</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.modalClose}>
            <Text style={styles.modalCloseText}>Done</Text>
          </Pressable>
        </View>
        <Text style={styles.modalHint}>Search or pick from the list — your product must match an existing category.</Text>
        <View style={styles.modalSearchWrap}>
          <Ionicons name="search" size={18} color="#6b7280" />
          <TextInput
            style={styles.modalSearchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search categories…"
            placeholderTextColor="#9ca3af"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={20} color="#9ca3af" />
            </Pressable>
          ) : null}
        </View>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.catEmpty}>{query.trim() ? 'No categories match your search.' : 'No categories available.'}</Text>
          }
          contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

type SubmitStage = 'upload' | 'create';

function getErrorDetails(error: unknown): { status?: number; message: string } {
  if (!error || typeof error !== 'object') return { message: 'Unknown error' };
  const e = error as {
    message?: string;
    response?: { status?: number; data?: unknown };
  };
  const status = e.response?.status;
  const data = e.response?.data;
  let message = '';
  if (data && typeof data === 'object') {
    const o = data as Record<string, unknown>;
    if (typeof o.message === 'string') message = o.message.trim();
    else if (typeof o.error === 'string') message = o.error.trim();
  }
  if (!message) message = String(e.message ?? 'Unknown error');
  return { status, message };
}

function buildSubmitDebugLine(stage: SubmitStage, error: unknown): string {
  const d = getErrorDetails(error);
  const stageLabel = stage === 'upload' ? 'upload stage' : 'create stage';
  const statusLabel = d.status != null ? `status ${d.status}` : 'no status';
  return `[${stageLabel}] ${statusLabel}: ${d.message} | host=${API_BASE_URL}`;
}

export function ProductCreateScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, tokens } = useAuth();
  const token = tokens?.accessToken;

  const [loadingGate, setLoadingGate] = useState(true);
  const [categories, setCategories] = useState<SellerCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stock, setStock] = useState('1');
  const [imageUris, setImageUris] = useState<string[]>([]);
  /** Optional SKUs / sizes / colors — sent as `variants` on create. */
  const [variantRows, setVariantRows] = useState<
    Array<{ key: string; name: string; price: string; stock: string; sku: string }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [condition, setCondition] = useState<ProductCondition>('new');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [moq, setMoq] = useState('1');
  const [trackInventory, setTrackInventory] = useState(true);
  const [freeShipping, setFreeShipping] = useState(false);
  const [shippingCost, setShippingCost] = useState('0');
  const [costPerKg, setCostPerKg] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [processingTime, setProcessingTime] = useState('1-2-days');

  const bottomPad = 24 + insets.bottom;

  const flatCategories = useMemo(() => flattenSellerCategories(categories), [categories]);
  const selectedCategoryName = useMemo(
    () => flatCategories.find((c) => c._id === categoryId)?.name,
    [flatCategories, categoryId],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const shop = await getMyShop();
        if (!alive) return;
        if (!shop) {
          Alert.alert('Shop required', 'Set up your shop before adding products.', [
            { text: 'Go to shop setup', onPress: () => navigation.replace('ShopSetup') },
          ]);
          return;
        }
        if (user?.kyc?.status !== 'approved') {
          Alert.alert('KYC required', 'Your KYC must be approved before creating products.', [
            { text: 'Go to verification', onPress: () => navigation.replace('KycSubmit') },
          ]);
          return;
        }
        setLoadingCategories(true);
        const cats = await getSellerCategories(token);
        if (!alive) return;
        setCategories(cats);
      } catch (e) {
        setError(getUserFacingApiMessage(e, 'Could not load product setup.'));
      } finally {
        if (alive) {
          setLoadingCategories(false);
          setLoadingGate(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [navigation, token, user?.kyc?.status]);

  /**
   * POST /api/products requires: title, description, category, price, images (non-empty).
   * Same minimum for draft and active — both buttons stay disabled until this is satisfied.
   */
  const canSubmitProduct = useMemo(() => {
    const rawPrice = price.trim();
    const p = rawPrice === '' ? NaN : Number(rawPrice);
    const m = Math.floor(Number(moq) || 0);
    const imgs = imageUris.length;
    return (
      title.trim().length > 1 &&
      description.trim().length > 2 &&
      categoryId.trim().length > 0 &&
      rawPrice !== '' &&
      Number.isFinite(p) &&
      p >= 0 &&
      m >= 1 &&
      imgs >= 1 &&
      imgs <= MAX_IMAGES
    );
  }, [title, description, categoryId, price, moq, imageUris.length]);

  const canContinue = useMemo(() => {
    if (step === 0) {
      return title.trim().length > 1 && description.trim().length > 2 && Boolean(categoryId.trim());
    }
    if (step === 1) {
      const raw = price.trim();
      const p = raw === '' ? NaN : Number(raw);
      const m = Math.floor(Number(moq) || 0);
      return raw !== '' && Number.isFinite(p) && p >= 0 && m >= 1;
    }
    return true;
  }, [step, title, description, categoryId, price, moq]);

  const slotsLeft = MAX_IMAGES - imageUris.length;

  const onPickImages = async () => {
    if (slotsLeft <= 0) {
      Alert.alert('Photo limit', `You can add up to ${MAX_IMAGES} images. Remove one to add another.`);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert('Photos', 'Allow photo access to upload product images.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
      selectionLimit: slotsLeft,
    });
    if (!result.canceled) {
      const next = result.assets.map((a) => a.uri).filter(Boolean);
      setImageUris((prev) => [...prev, ...next].slice(0, MAX_IMAGES));
    }
  };

  const removeImageAt = (index: number) => {
    setImageUris((prev) => prev.filter((_, i) => i !== index));
  };

  const makeCover = (index: number) => {
    if (index <= 0) return;
    setImageUris((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  };

  const addVariantRow = () => {
    setVariantRows((prev) => [
      ...prev,
      { key: `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: '', price: '', stock: '', sku: '' },
    ]);
  };

  const updateVariantRow = (key: string, patch: Partial<{ name: string; price: string; stock: string; sku: string }>) => {
    setVariantRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const removeVariantRow = (key: string) => {
    setVariantRows((prev) => prev.filter((r) => r.key !== key));
  };

  const goNext = () => {
    setError(null);
    if (step === 0) {
      if (title.trim().length < 2 || description.trim().length < 3 || !categoryId) {
        setError('Add a title, description, and category to continue.');
        return;
      }
    }
    if (step === 1) {
      const raw = price.trim();
      const p = raw === '' ? NaN : Number(raw);
      if (raw === '' || !Number.isFinite(p) || p < 0) {
        setError('Enter a valid price (zero or greater).');
        return;
      }
      const m = Math.floor(Number(moq) || 0);
      if (m < 1) {
        setError('Minimum order quantity (MOQ) must be at least 1.');
        return;
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goBack = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const submit = async (status: 'draft' | 'active') => {
    if (!token) {
      showToast('Please sign in again.', 'error');
      return;
    }
    if (!canSubmitProduct) {
      showToast(
        'Add title, description, category, price, MOQ, and at least one photo (max 8) to save or publish.',
        'error',
      );
      return;
    }

    setSubmitting(true);
    setUploading(true);
    setError(null);
    let stage: SubmitStage = 'upload';
    try {
      const uploaded: string[] = [];
      for (const uri of imageUris) {
        const file = await uploadAsset(uri, 'product', token);
        uploaded.push(file.url);
      }
      setUploading(false);

      const basePrice = Number(price);
      const baseStock = Math.max(0, Math.floor(Number(stock) || 0));
      const variantsPayload: ProductVariantPayload[] = variantRows
        .filter((v) => v.name.trim().length > 0)
        .map((v) => {
          const rowPrice = v.price.trim() ? Number(v.price) : basePrice;
          const rowStock = v.stock.trim() === '' ? baseStock : Math.max(0, Math.floor(Number(v.stock) || 0));
          return {
            name: v.name.trim(),
            price: Number.isFinite(rowPrice) && rowPrice >= 0 ? rowPrice : basePrice,
            stock: rowStock,
            sku: v.sku.trim() || undefined,
            active: true,
          };
        });

      const cap = compareAtPrice.trim() ? Number(compareAtPrice) : undefined;
      const moqNum = Math.max(1, Math.floor(Number(moq) || 1));
      const qty = Math.max(0, Math.floor(Number(stock) || 0));
      const w = weightKg.trim() ? Number(weightKg) : 0;
      const shipCost = freeShipping ? 0 : Math.max(0, Number(shippingCost) || 0);
      const cpkParsed = costPerKg.trim() ? Number(costPerKg) : null;
      const costPerKgOut =
        cpkParsed != null && Number.isFinite(cpkParsed) && cpkParsed >= 0 ? cpkParsed : null;

      stage = 'create';
      await createProduct(
        {
          title: title.trim(),
          description: description.trim(),
          category: categoryId,
          price: basePrice,
          currency: 'NGN',
          images: uploaded,
          condition,
          ...(cap != null && Number.isFinite(cap) && cap > 0 ? { compareAtPrice: cap } : {}),
          inventory: {
            quantity: qty,
            trackQuantity: trackInventory,
            moq: moqNum,
          },
          shipping: {
            weight: Number.isFinite(w) && w >= 0 ? w : 0,
            freeShipping,
            shippingCost: shipCost,
            costPerKg: costPerKgOut,
            processingTime,
          },
          seo: { tags: [], metaTitle: '', metaDescription: '' },
          variants: variantsPayload.length > 0 ? variantsPayload : [],
          status,
        },
        token,
      );

      showToast(status === 'active' ? 'Product published' : 'Draft saved', 'success');
      navigation.goBack();
    } catch (e) {
      const msg = getUserFacingApiMessage(e, 'Could not create product.');
      const debug = buildSubmitDebugLine(stage, e);
      showToast(`${msg} (${stage})`, 'error');
      setError(`${msg}\n${debug}`);
      console.warn('[ProductCreate submit failed]', debug);
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  };

  if (loadingGate) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View style={[styles.headerRow, { paddingTop: Math.max(insets.top, 12), paddingHorizontal: 16 }]}>
          <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={20} color="#111827" />
          </Pressable>
          <Text style={styles.headerTitle}>Add product</Text>
          <View style={styles.iconBtn} />
        </View>

        <View style={styles.stepTrack}>
          <Text style={styles.stepTrackLabel}>
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </Text>
          <View style={styles.stepDots}>
            {STEPS.map((_, i) => (
              <View key={`step-dot-${i}`} style={[styles.stepDot, i === step && styles.stepDotActive]} />
            ))}
          </View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.stepScroll}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: bottomPad,
          }}
        >
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {step === 0 ? (
            <>
              <Text style={styles.sectionLabel}>Product details</Text>
              <Text style={styles.stepHint}>Same basics as the web form: what it is, how you describe it, and category.</Text>

              <Text style={styles.label}>Title</Text>
              <IconTextField icon="pricetag-outline" value={title} onChangeText={setTitle} placeholder="Product name" />

              <Text style={styles.label}>Description</Text>
              <IconMultilineField
                icon="document-text-outline"
                value={description}
                onChangeText={setDescription}
                placeholder="Describe this product — required for listing"
              />

              <Text style={styles.label}>Category</Text>
              <Pressable
                style={({ pressed }) => [styles.categoryTrigger, pressed && styles.pressed]}
                onPress={() => setCategoryModalOpen(true)}
                disabled={loadingCategories}
              >
                <Ionicons name="grid-outline" size={20} color={categoryId ? FOREST : '#9ca3af'} />
                <View style={styles.categoryTriggerText}>
                  {loadingCategories ? (
                    <ActivityIndicator color={FOREST} />
                  ) : (
                    <>
                      <Text style={[styles.categoryTriggerTitle, !categoryId && styles.categoryTriggerPlaceholder]}>
                        {selectedCategoryName || 'Tap to search and select'}
                      </Text>
                      <Text style={styles.categoryTriggerSub}>Search categories in the sheet — no long scroll here.</Text>
                    </>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
              </Pressable>

              <Text style={styles.label}>Condition</Text>
              <Text style={styles.fieldSub}>How close to new is this item? (Web “Discover” / condition.)</Text>
              <View style={styles.chipWrap}>
                {PRODUCT_CONDITIONS.map((c) => {
                  const on = condition === c.value;
                  return (
                    <Pressable
                      key={c.value}
                      style={[styles.optionChip, on && styles.optionChipOn]}
                      onPress={() => setCondition(c.value)}
                    >
                      <Text style={[styles.optionChipText, on && styles.optionChipTextOn]}>{c.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <Text style={styles.sectionLabel}>Price & stock intelligence</Text>
              <Text style={styles.stepHint}>Exchange protocol: list price, optional “was” price, inventory and MOQ.</Text>

              <Text style={styles.label}>Price (₦)</Text>
              <IconTextField
                icon="cash-outline"
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />

              <Text style={styles.label}>Compare at price (₦)</Text>
              <Text style={styles.fieldSub}>Optional “was” price shown with strikethrough on some storefronts.</Text>
              <IconTextField
                icon="pricetags-outline"
                value={compareAtPrice}
                onChangeText={setCompareAtPrice}
                keyboardType="decimal-pad"
                placeholder="Leave empty if none"
              />

              <ToggleRow
                icon="eye-outline"
                label="Track inventory"
                sub="When off, quantity may still be sent but you are not emphasizing stock tracking."
                value={trackInventory}
                onValueChange={setTrackInventory}
              />

              <Text style={styles.label}>Quantity available</Text>
              <IconTextField
                icon="cube-outline"
                value={stock}
                onChangeText={setStock}
                keyboardType="number-pad"
                placeholder="10"
              />

              <Text style={styles.label}>Minimum order quantity (MOQ)</Text>
              <IconTextField
                icon="cart-outline"
                value={moq}
                onChangeText={setMoq}
                keyboardType="number-pad"
                placeholder="1"
              />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Text style={styles.sectionLabel}>Logistics protocol</Text>
              <Text style={styles.stepHint}>Shipping rules: free shipping, flat fee, optional per-kg rate, weight and handling time.</Text>

              <ToggleRow
                icon="gift-outline"
                label="Free shipping"
                sub="Buyers pay no delivery fee for this product."
                value={freeShipping}
                onValueChange={(v) => {
                  setFreeShipping(v);
                  if (v) setShippingCost('0');
                }}
              />

              {!freeShipping ? (
                <>
                  <Text style={styles.label}>Delivery fee (₦) — flat rate</Text>
                  <IconTextField
                    icon="car-outline"
                    value={shippingCost}
                    onChangeText={setShippingCost}
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                </>
              ) : (
                <Text style={styles.fieldSubMuted}>Flat delivery fee is waived while free shipping is on.</Text>
              )}

              <Text style={styles.label}>Cost per kg (₦) — optional</Text>
              <Text style={styles.fieldSub}>For weight-based logistics pricing, if your backend uses it.</Text>
              <IconTextField
                icon="scale-outline"
                value={costPerKg}
                onChangeText={setCostPerKg}
                keyboardType="decimal-pad"
                placeholder="Leave empty if not used"
              />

              <Text style={styles.label}>Weight (kg)</Text>
              <Text style={styles.fieldSub}>Used with weight-based delivery estimates.</Text>
              <IconTextField
                icon="barbell-outline"
                value={weightKg}
                onChangeText={setWeightKg}
                keyboardType="decimal-pad"
                placeholder="e.g. 0.5"
              />

              <Text style={styles.label}>Processing time</Text>
              <View style={styles.chipWrap}>
                {PROCESSING_TIMES.map((p) => {
                  const on = processingTime === p.value;
                  return (
                    <Pressable
                      key={p.value}
                      style={[styles.optionChip, on && styles.optionChipOn]}
                      onPress={() => setProcessingTime(p.value)}
                    >
                      <Text style={[styles.optionChipText, on && styles.optionChipTextOn]}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <Text style={styles.sectionLabel}>Varieties & photos</Text>
              <Text style={styles.stepHint}>Optional variants, then images (required to publish). Matches web gallery + options.</Text>

              <Text style={styles.subSectionLabel}>Varieties (optional)</Text>
              <Text style={styles.variantIntro}>
                Sizes, colors, packs — same idea as web variants. Empty name rows are ignored.
              </Text>
              {variantRows.map((row) => (
                <View key={row.key} style={styles.variantCard}>
                  <View style={styles.variantCardTop}>
                    <Ionicons name="layers-outline" size={18} color={FOREST} />
                    <Text style={styles.variantCardTitle}>Variety</Text>
                    <Pressable
                      onPress={() => removeVariantRow(row.key)}
                      hitSlop={8}
                      style={({ pressed }) => [styles.variantRemove, pressed && styles.pressed]}
                    >
                      <Ionicons name="trash-outline" size={18} color="#b91c1c" />
                    </Pressable>
                  </View>
                  <Text style={styles.variantFieldLabel}>Name</Text>
                  <IconTextField
                    icon="color-palette-outline"
                    value={row.name}
                    onChangeText={(t) => updateVariantRow(row.key, { name: t })}
                    placeholder="e.g. Red · Large · 6-pack"
                  />
                  <Text style={styles.variantFieldLabel}>Price (₦) — optional</Text>
                  <IconTextField
                    icon="cash-outline"
                    value={row.price}
                    onChangeText={(t) => updateVariantRow(row.key, { price: t })}
                    keyboardType="decimal-pad"
                    placeholder={`Default: ${price || 'base'}`}
                  />
                  <Text style={styles.variantFieldLabel}>Stock</Text>
                  <IconTextField
                    icon="cube-outline"
                    value={row.stock}
                    onChangeText={(t) => updateVariantRow(row.key, { stock: t })}
                    keyboardType="number-pad"
                    placeholder="Same as main qty if empty"
                  />
                  <Text style={styles.variantFieldLabel}>SKU — optional</Text>
                  <IconTextField
                    icon="barcode-outline"
                    value={row.sku}
                    onChangeText={(t) => updateVariantRow(row.key, { sku: t })}
                    placeholder="Internal code"
                  />
                </View>
              ))}
              <Pressable style={({ pressed }) => [styles.addVariantBtn, pressed && styles.pressed]} onPress={addVariantRow}>
                <Ionicons name="add-circle-outline" size={20} color={FOREST} />
                <Text style={styles.addVariantBtnText}>Add another variety</Text>
              </Pressable>

              <Text style={styles.subSectionLabel}>Photos</Text>
              <View style={styles.mediaCard}>
                <View style={styles.mediaCardHeader}>
                  <View style={styles.mediaIconCircle}>
                    <Ionicons name="images" size={22} color={FOREST} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mediaCardTitle}>Product gallery</Text>
                    <Text style={styles.mediaCardSub}>
                      Up to {MAX_IMAGES} images; first is the <Text style={styles.mediaEm}>cover</Text>.
                    </Text>
                  </View>
                </View>
                <Text style={styles.mediaCounter}>
                  {imageUris.length} / {MAX_IMAGES}
                  {slotsLeft > 0 ? ` · ${slotsLeft} more` : ' · max'}
                </Text>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaStrip}>
                  {imageUris.map((uri, index) => (
                    <View key={`${uri}-${index}`} style={styles.thumbWrap}>
                      <Image source={{ uri }} style={styles.thumb} />
                      {index === 0 ? (
                        <View style={styles.coverBadge}>
                          <Text style={styles.coverBadgeText}>Cover</Text>
                        </View>
                      ) : (
                        <Pressable style={styles.makeCoverBtn} onPress={() => makeCover(index)} hitSlop={4}>
                          <Ionicons name="star-outline" size={14} color="#ffffff" />
                          <Text style={styles.makeCoverText}>Cover</Text>
                        </Pressable>
                      )}
                      <Pressable style={styles.thumbRemove} onPress={() => removeImageAt(index)} hitSlop={6}>
                        <Ionicons name="close" size={16} color="#ffffff" />
                      </Pressable>
                    </View>
                  ))}
                  {slotsLeft > 0 ? (
                    <Pressable style={styles.addTile} onPress={() => void onPickImages()}>
                      <Ionicons name="add" size={32} color={FOREST} />
                      <Text style={styles.addTileText}>Add</Text>
                      <Text style={styles.addTileHint}>multi</Text>
                    </Pressable>
                  ) : null}
                </ScrollView>

                {imageUris.length === 0 ? (
                  <Pressable style={({ pressed }) => [styles.mediaPrimaryBtn, pressed && styles.pressed]} onPress={() => void onPickImages()}>
                    <Ionicons name="cloud-upload-outline" size={20} color="#ffffff" />
                    <Text style={styles.mediaPrimaryBtnText}>Select from library</Text>
                  </Pressable>
                ) : (
                  <Pressable style={({ pressed }) => [styles.mediaSecondaryBtn, pressed && styles.pressed]} onPress={() => void onPickImages()}>
                    <Ionicons name="add-outline" size={18} color={FOREST} />
                    <Text style={styles.mediaSecondaryBtnText}>Add more photos</Text>
                  </Pressable>
                )}
              </View>

              {!canSubmitProduct ? (
                <Text style={styles.recapWarn}>
                  API requires title, description, category, price, MOQ, and at least one uploaded image (max {MAX_IMAGES})
                  before Save draft or Publish.
                </Text>
              ) : (
                <Text style={styles.recapOk}>All required fields are set — you can save a draft or publish.</Text>
              )}
            </>
          ) : null}
        </ScrollView>

        <View style={[styles.footerNav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {step < STEPS.length - 1 ? (
            <View style={styles.footerRow}>
              {step > 0 ? (
                <Pressable style={({ pressed }) => [styles.footerGhost, pressed && styles.pressed]} onPress={goBack}>
                  <Text style={styles.footerGhostText}>Back</Text>
                </Pressable>
              ) : (
                <View style={styles.footerGhostSpacer} />
              )}
              <Pressable
                style={({ pressed }) => [
                  styles.footerNext,
                  !canContinue && styles.footerNextDisabled,
                  pressed && canContinue && styles.pressed,
                ]}
                onPress={goNext}
                disabled={!canContinue}
              >
                <Text style={styles.footerNextText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.footerRowLast}>
              <Pressable style={({ pressed }) => [styles.footerGhost, pressed && styles.pressed]} onPress={goBack}>
                <Text style={styles.footerGhostText}>Back</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, styles.draftBtn, (!canSubmitProduct || submitting) && styles.disabled]}
                onPress={() => void submit('draft')}
                disabled={!canSubmitProduct || submitting}
              >
                <Text style={styles.draftText}>{uploading ? 'Uploading…' : 'Save draft'}</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, styles.publishBtn, (!canSubmitProduct || submitting) && styles.disabled]}
                onPress={() => void submit('active')}
                disabled={!canSubmitProduct || submitting}
              >
                <Text style={styles.publishText}>{submitting ? 'Publishing…' : 'Publish'}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <CategorySearchModal
        visible={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        rows={flatCategories}
        selectedId={categoryId}
        onSelect={setCategoryId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8F9F8' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  headerTitle: { fontFamily: font.display, fontSize: 22, letterSpacing: track.display, color: '#111827' },
  error: { color: '#b91c1c', marginBottom: 10, fontFamily: font.body },
  stepTrack: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  stepTrackLabel: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#374151',
    marginBottom: 8,
    letterSpacing: track.ui,
  },
  stepDots: { flexDirection: 'row', gap: 6 },
  stepDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e5e7eb',
    maxWidth: 72,
  },
  stepDotActive: { backgroundColor: FOREST },
  stepScroll: { flex: 1 },
  stepHint: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
    lineHeight: lh(13, 1.4),
    marginBottom: 12,
  },
  fieldSub: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 6,
    lineHeight: lh(12),
  },
  fieldSubMuted: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#9ca3af',
    fontStyle: 'italic',
    marginBottom: 10,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#ffffff',
  },
  optionChipOn: { borderColor: FOREST, backgroundColor: MINT_BG },
  optionChipText: { fontFamily: font.body, fontSize: 13, color: '#374151' },
  optionChipTextOn: { fontFamily: font.emphasis, color: FOREST },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#e5e7eb',
  },
  toggleTextCol: { flex: 1 },
  toggleLabel: { fontFamily: font.emphasis, fontSize: 14, color: '#111827' },
  toggleSub: { fontFamily: font.body, fontSize: 12, color: '#6b7280', marginTop: 2, lineHeight: lh(12) },
  subSectionLabel: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    marginTop: 16,
    marginBottom: 6,
    letterSpacing: track.ui,
  },
  footerNav: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  footerGhost: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    minWidth: 88,
    alignItems: 'center',
  },
  footerGhostSpacer: { width: 88 },
  footerGhostText: { fontFamily: font.emphasis, fontSize: 15, color: '#374151' },
  footerNext: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: FOREST,
    paddingVertical: 14,
    borderRadius: 14,
  },
  footerNextDisabled: { backgroundColor: '#9ca3af', opacity: 0.85 },
  footerNextText: { fontFamily: font.emphasis, fontSize: 16, color: '#ffffff' },
  footerRowLast: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recapWarn: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#b45309',
    marginTop: 12,
    lineHeight: lh(13, 1.35),
  },
  recapOk: {
    fontFamily: font.body,
    fontSize: 13,
    color: FOREST,
    marginTop: 12,
    lineHeight: lh(13, 1.35),
  },
  sectionLabel: {
    fontFamily: font.emphasis,
    fontSize: 11,
    letterSpacing: track.label,
    color: '#6b7280',
    textTransform: 'uppercase',
    marginTop: 18,
    marginBottom: 4,
  },
  label: { fontFamily: font.emphasis, fontSize: 13, color: FOREST, marginBottom: 6, marginTop: 10 },
  iconFieldWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    minHeight: 48,
  },
  iconFieldWrapMultiline: { alignItems: 'flex-start', minHeight: 120, paddingVertical: 10 },
  iconFieldIcon: { marginLeft: 14, marginRight: 4 },
  iconFieldIconTop: { marginTop: 4 },
  iconFieldInput: {
    flex: 1,
    paddingVertical: 12,
    paddingRight: 14,
    fontFamily: font.body,
    color: '#111827',
    fontSize: 15,
  },
  iconFieldInputMultiline: { minHeight: 100, lineHeight: lh(15) },
  categoryTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  categoryTriggerText: { flex: 1 },
  categoryTriggerTitle: { fontFamily: font.emphasis, fontSize: 15, color: '#111827', letterSpacing: track.ui },
  categoryTriggerPlaceholder: { color: '#9ca3af', fontFamily: font.body },
  categoryTriggerSub: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    lineHeight: lh(12),
  },
  pressed: { opacity: 0.92 },
  variantIntro: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#4b5563',
    lineHeight: lh(13, 1.4),
    marginBottom: 10,
  },
  variantCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 12,
    gap: 6,
  },
  variantCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  variantCardTitle: {
    flex: 1,
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#111827',
    letterSpacing: track.ui,
  },
  variantRemove: { padding: 4 },
  variantFieldLabel: {
    fontFamily: font.emphasis,
    fontSize: 11,
    letterSpacing: track.label,
    color: '#6b7280',
    marginTop: 6,
    marginBottom: 4,
  },
  addVariantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#86efac',
    backgroundColor: MINT_BG,
    marginBottom: 4,
  },
  addVariantBtnText: { fontFamily: font.emphasis, fontSize: 14, color: FOREST },
  mediaCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    marginTop: 4,
  },
  mediaCardHeader: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  mediaIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: MINT_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaCardTitle: {
    fontFamily: font.emphasis,
    fontSize: 17,
    color: '#111827',
    letterSpacing: track.ui,
    marginBottom: 6,
  },
  mediaCardSub: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#4b5563',
    lineHeight: lh(13, 1.45),
  },
  mediaEm: { fontFamily: font.emphasis, color: FOREST },
  mediaCounter: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
    marginTop: 14,
    marginBottom: 10,
  },
  mediaStrip: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  thumbWrap: { width: 96, height: 96, borderRadius: 14, overflow: 'hidden', backgroundColor: '#e5e7eb' },
  thumb: { width: '100%', height: '100%' },
  coverBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(20, 83, 45, 0.88)',
    paddingVertical: 4,
    alignItems: 'center',
  },
  coverBadgeText: { fontFamily: font.emphasis, fontSize: 10, color: '#ffffff', letterSpacing: 0.5 },
  makeCoverBtn: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8,
    paddingVertical: 4,
  },
  makeCoverText: { fontFamily: font.emphasis, fontSize: 9, color: '#ffffff' },
  thumbRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: {
    width: 96,
    height: 96,
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#86efac',
    backgroundColor: MINT_BG,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  addTileText: { fontFamily: font.emphasis, fontSize: 11, color: FOREST, marginTop: 4 },
  addTileHint: { fontFamily: font.body, fontSize: 9, color: '#15803d', marginTop: 2 },
  mediaPrimaryBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: FOREST,
    paddingVertical: 14,
    borderRadius: 14,
  },
  mediaPrimaryBtnText: { fontFamily: font.emphasis, fontSize: 15, color: '#ffffff' },
  mediaSecondaryBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  mediaSecondaryBtnText: { fontFamily: font.emphasis, fontSize: 14, color: FOREST },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtn: { borderWidth: 1, borderColor: BORDER, backgroundColor: '#ffffff' },
  publishBtn: { backgroundColor: FOREST },
  draftText: { fontFamily: font.emphasis, color: '#374151' },
  publishText: { fontFamily: font.emphasis, color: '#ffffff' },
  disabled: { opacity: 0.5 },
  modalRoot: { flex: 1, backgroundColor: '#F8F9F8' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  modalTitle: { fontFamily: font.display, fontSize: 20, color: '#111827', letterSpacing: track.display },
  modalClose: { paddingVertical: 8, paddingHorizontal: 4 },
  modalCloseText: { fontFamily: font.emphasis, fontSize: 16, color: FOREST },
  modalHint: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    lineHeight: lh(13, 1.4),
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#ffffff',
  },
  modalSearchInput: {
    flex: 1,
    fontFamily: font.body,
    fontSize: 16,
    color: '#111827',
    paddingVertical: 4,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f3f4f6',
    backgroundColor: '#ffffff',
  },
  catRowSelected: { backgroundColor: MINT_BG },
  catRowPressed: { opacity: 0.9 },
  catRowIcon: { marginRight: 10 },
  catRowName: { flex: 1, fontFamily: font.body, fontSize: 15, color: '#111827' },
  catRowNameSelected: { fontFamily: font.emphasis, color: FOREST },
  catEmpty: {
    textAlign: 'center',
    fontFamily: font.body,
    fontSize: 14,
    color: '#9ca3af',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
});
