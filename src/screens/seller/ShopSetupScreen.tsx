import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { createShop, getMyShop } from '@api/shops';
import { getSellerCategories } from '@api/seller';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';
const CARD_GREY = '#f3f4f6';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<MainStackParamList, 'ShopSetup'>;

function slugify(name: string): string {
  const s = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return s || 'my-shop';
}

export function ShopSetupScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { user, tokens } = useAuth();
  const { showToast } = useToast();
  const [checked, setChecked] = useState(false);
  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [instagram, setInstagram] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [responseTime, setResponseTime] = useState('within-day');
  const [returnPolicy, setReturnPolicy] = useState('No returns accepted');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const categoriesQ = useQuery({
    queryKey: ['sellerCategoriesForShopSetup', tokens?.accessToken],
    queryFn: () => getSellerCategories(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
    staleTime: 5 * 60 * 1000,
  });


  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);
  const headerTop = Math.max(insets.top, 12);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (user?.kyc?.status !== 'approved') {
          if (!alive) return;
          Alert.alert('Verification required', 'Complete seller verification before setting up your shop.', [
            { text: 'Go to verification', onPress: () => navigation.replace('KycSubmit') },
          ]);
          return;
        }
        const shop = await getMyShop();
        if (!alive) return;
        if (shop) {
          Alert.alert('Shop ready', 'You already have a shop. Opening your home.', [
            { text: 'OK', onPress: () => navigation.replace('MainTabs') },
          ]);
        }
      } catch {
        /* allow setup if check fails */
      } finally {
        if (alive) setChecked(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [navigation, user?.kyc?.status]);

  useEffect(() => {
    if (shopName.trim()) {
      setShopSlug(slugify(shopName));
    }
  }, [shopName]);

  const canContinueStep1 = useMemo(() => {
    return Boolean(shopName.trim() && shopSlug.trim());
  }, [shopName, shopSlug]);

  const canContinueStep2 = useMemo(() => {
    return Boolean(businessType.trim() && businessName.trim() && address.trim());
  }, [businessType, businessName, address]);

  const canContinue = step === 1 ? canContinueStep1 : step === 2 ? canContinueStep2 : true;
  const filteredCategories = useMemo(() => {
    const list = categoriesQ.data ?? [];
    const q = categorySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => c.name.toLowerCase().includes(q));
  }, [categoriesQ.data, categorySearch]);
  const canUseCustomCategory = useMemo(() => {
    const q = categorySearch.trim();
    if (!q) return false;
    return !(categoriesQ.data ?? []).some((c) => c.name.toLowerCase() === q.toLowerCase());
  }, [categoriesQ.data, categorySearch]);

  const goNext = () => {
    setError(null);
    if (step === 1 && !canContinueStep1) {
      setError('Shop name and slug are required.');
      return;
    }
    if (step === 2 && !canContinueStep2) {
      setError('Fill in all business details.');
      return;
    }
    if (step < 3) setStep((s) => (s + 1) as 1 | 2 | 3);
  };

  const onSubmit = async () => {
    setError(null);
    const name = shopName.trim();
    if (!name) {
      setError('Enter a shop name.');
      return;
    }
    const slug = (shopSlug.trim() || slugify(name)).toLowerCase();
    const categories = selectedCategory ? [selectedCategory] : [];

    setPending(true);
    try {
      await createShop({
        shopName: name,
        shopSlug: slug,
        description: description.trim() || undefined,
        categories: categories.length ? categories : undefined,
        businessInfo: {
          businessType: businessType.trim() || undefined,
          businessName: businessName.trim() || undefined,
          businessAddress: address.trim() || undefined,
        },
        socialLinks: {
          instagram: instagram.trim(),
          whatsapp: whatsapp.trim(),
        },
        settings: {
          responseTime: responseTime.trim() || 'within-day',
          returnPolicy: returnPolicy.trim() || 'No returns accepted',
        },
      });
      showToast('Shop setup submitted successfully', 'success');
      navigation.replace('MainTabs');
    } catch (e: unknown) {
      setError(getUserFacingApiMessage(e, 'Could not create your shop. Check the slug and try again.'));
    } finally {
      setPending(false);
    }
  };

  if (!checked) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: headerTop }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.replace('MainTabs')} hitSlop={12}>
          <Ionicons name="close" size={24} color={PRIMARY} />
          <Text style={styles.backText}>Close</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Ionicons name="storefront-outline" size={20} color={PRIMARY} />
              <Text style={styles.headline}>Set up your shop</Text>
            </View>
            <Text style={styles.subtitle}>
              Mirror the web seller wizard — you can refine details later from the dashboard.
            </Text>
            <View style={styles.stepsRow}>
              <View style={[styles.stepPill, step >= 1 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 1 && styles.stepPillTextActive]}>1. Shop</Text>
              </View>
              <View style={[styles.stepPill, step >= 2 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 2 && styles.stepPillTextActive]}>2. Business</Text>
              </View>
              <View style={[styles.stepPill, step >= 3 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 3 && styles.stepPillTextActive]}>3. Social & settings</Text>
              </View>
            </View>

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            {step === 1 ? (
              <>
                <Text style={styles.label}>Shop name</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="storefront-outline" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="Taja Organics"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={shopName}
                    onChangeText={setShopName}
                  />
                </View>

                <Text style={styles.label}>Shop URL slug</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="link-outline" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="taja-organics"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    autoCapitalize="none"
                    value={shopSlug}
                    onChangeText={(t) => setShopSlug(t.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  />
                </View>

                <Text style={styles.label}>Description</Text>
                <View style={[styles.inputRow, styles.inputRowTop]}>
                  <Ionicons name="document-text-outline" size={16} color={PRIMARY} style={styles.inputTopIcon} />
                  <TextInput
                    style={[styles.inputInline, styles.inputInlineMultiline]}
                    placeholder="What do you sell?"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    multiline
                    value={description}
                    onChangeText={setDescription}
                  />
                </View>

                <Text style={styles.label}>Categories (comma-separated)</Text>
                <Pressable style={styles.inputRow} onPress={() => setShowCategoryModal(true)}>
                  <Ionicons name="pricetags-outline" size={16} color={PRIMARY} />
                  <Text style={[styles.selectValue, !selectedCategory && styles.selectPlaceholder]}>
                    {selectedCategory || 'Select a category'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color="#6b7280" />
                </Pressable>
                {categoriesQ.isLoading ? <Text style={styles.helperText}>Loading categories...</Text> : null}
                {categoriesQ.isError ? <Text style={styles.helperText}>Could not load categories, you can still continue.</Text> : null}
              </>
            ) : null}

            {step === 2 ? (
              <>
                <Text style={styles.section}>Business</Text>
                <Text style={styles.label}>Business type</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="briefcase-outline" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="e.g. Sole trader, Limited company"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={businessType}
                    onChangeText={setBusinessType}
                  />
                </View>

                <Text style={styles.label}>Legal / business name</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="business-outline" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="Registered name"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={businessName}
                    onChangeText={setBusinessName}
                  />
                </View>

                <Text style={styles.label}>Address</Text>
                <View style={[styles.inputRow, styles.inputRowTop]}>
                  <Ionicons name="location-outline" size={16} color={PRIMARY} style={styles.inputTopIcon} />
                  <TextInput
                    style={[styles.inputInline, styles.inputInlineMultiline]}
                    placeholder="Street, city, state"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    multiline
                    value={address}
                    onChangeText={setAddress}
                  />
                </View>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <Text style={styles.section}>Social links</Text>
                <Text style={styles.label}>Instagram (optional)</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="logo-instagram" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="@yourshop"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={instagram}
                    onChangeText={setInstagram}
                  />
                </View>
                <Text style={styles.label}>WhatsApp (optional)</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="logo-whatsapp" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="2348012345678"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={whatsapp}
                    onChangeText={setWhatsapp}
                  />
                </View>

                <Text style={styles.section}>Settings</Text>
                <Text style={styles.label}>Response time</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="time-outline" size={16} color={PRIMARY} />
                  <TextInput
                    style={styles.inputInline}
                    placeholder="within-day"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    value={responseTime}
                    onChangeText={setResponseTime}
                  />
                </View>
                <Text style={styles.label}>Return policy</Text>
                <View style={[styles.inputRow, styles.inputRowTop]}>
                  <Ionicons name="document-lock-outline" size={16} color={PRIMARY} style={styles.inputTopIcon} />
                  <TextInput
                    style={[styles.inputInline, styles.inputInlineMultiline]}
                    placeholder="No returns accepted"
                    placeholderTextColor="rgba(21,128,61,0.45)"
                    multiline
                    value={returnPolicy}
                    onChangeText={setReturnPolicy}
                  />
                </View>
              </>
            ) : null}

            <View style={styles.actionsRow}>
              {step > 1 ? (
                <Pressable style={styles.secondaryBtn} onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                  <Text style={styles.secondaryBtnText}>Back</Text>
                </Pressable>
              ) : null}
              {step < 3 ? (
                <Pressable
                  style={({ pressed }) => [styles.cta, styles.ctaGrow, pressed && styles.pressed, !canContinue && styles.ctaDisabled]}
                  onPress={goNext}
                  disabled={!canContinue}
                >
                  <Text style={styles.ctaText}>Continue</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={({ pressed }) => [styles.cta, styles.ctaGrow, pressed && styles.pressed, pending && styles.ctaDisabled]}
                  onPress={onSubmit}
                  disabled={pending}
                >
                  <Text style={styles.ctaText}>{pending ? 'Submitting…' : 'Create shop'}</Text>
                </Pressable>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <Pressable style={styles.selectBackdrop} onPress={() => setShowCategoryModal(false)}>
          <Pressable style={styles.selectSheet} onPress={() => null}>
            <View style={styles.selectHeader}>
              <Text style={styles.selectTitle}>Select category</Text>
              <Pressable hitSlop={8} onPress={() => setShowCategoryModal(false)}>
                <Ionicons name="close" size={20} color="#374151" />
              </Pressable>
            </View>
            <View style={styles.searchCategoryRow}>
              <Ionicons name="search-outline" size={16} color="#6b7280" />
              <TextInput
                style={styles.searchCategoryInput}
                placeholder="Search categories"
                placeholderTextColor="#9ca3af"
                value={categorySearch}
                onChangeText={setCategorySearch}
              />
            </View>
            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
              {filteredCategories.map((c) => (
                <Pressable
                  key={c._id}
                  style={[styles.optionRow, selectedCategory === c.name && styles.optionRowActive]}
                  onPress={() => {
                    setSelectedCategory(c.name);
                    setShowCategoryModal(false);
                    setCategorySearch('');
                  }}
                >
                  <Text style={[styles.optionText, selectedCategory === c.name && styles.optionTextActive]}>{c.name}</Text>
                  {selectedCategory === c.name ? <Ionicons name="checkmark" size={16} color={PRIMARY} /> : null}
                </Pressable>
              ))}
              {canUseCustomCategory ? (
                <Pressable
                  style={[styles.optionRow, styles.optionRowCreate]}
                  onPress={() => {
                    setSelectedCategory(categorySearch.trim());
                    setShowCategoryModal(false);
                    setCategorySearch('');
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.optionCreateTitle}>Use "{categorySearch.trim()}"</Text>
                    <Text style={styles.optionCreateSub}>Create and use this category now</Text>
                  </View>
                  <Ionicons name="add-circle-outline" size={18} color={PRIMARY} />
                </Pressable>
              ) : null}
              {filteredCategories.length === 0 && !canUseCustomCategory ? (
                <Text style={styles.emptyCategoryResult}>No category found.</Text>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  loadingText: { fontFamily: font.body, color: '#6b7280' },
  scroll: { paddingHorizontal: 20, paddingTop: 76 },
  fixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backText: { fontFamily: font.emphasis, fontSize: 16, letterSpacing: track.ui, color: PRIMARY },
  card: {
    backgroundColor: CARD_GREY,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  headline: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 0,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    marginBottom: 16,
  },
  section: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
    marginTop: 8,
    marginBottom: 4,
  },
  stepsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  stepPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stepPillActive: {
    borderColor: '#86efac',
    backgroundColor: '#dcfce7',
  },
  stepPillText: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#4b5563',
  },
  stepPillTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  errorBanner: {
    fontFamily: font.body,
    color: '#b91c1c',
    marginBottom: 12,
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.25)',
    paddingHorizontal: 12,
  },
  inputRowTop: {
    alignItems: 'flex-start',
  },
  inputTopIcon: {
    marginTop: 12,
  },
  inputInline: {
    flex: 1,
    fontFamily: font.body,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
    paddingVertical: 12,
  },
  inputInlineMultiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  selectValue: {
    flex: 1,
    fontFamily: font.body,
    fontSize: 16,
    color: '#111827',
    paddingVertical: 12,
  },
  selectPlaceholder: {
    color: 'rgba(21,128,61,0.45)',
  },
  helperText: {
    marginTop: -8,
    marginBottom: 10,
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  selectBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  selectSheet: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 12,
  },
  selectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  selectTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    color: '#111827',
  },
  optionRow: {
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  optionRowActive: {
    borderColor: '#86efac',
    backgroundColor: '#dcfce7',
  },
  optionRowCreate: {
    borderColor: '#86efac',
    backgroundColor: '#ecfdf5',
  },
  optionText: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#374151',
  },
  optionTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  optionCreateTitle: {
    fontFamily: font.emphasis,
    fontSize: 13,
    color: '#14532d',
  },
  optionCreateSub: {
    marginTop: 2,
    fontFamily: font.body,
    fontSize: 11,
    color: '#4b5563',
  },
  searchCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  searchCategoryInput: {
    flex: 1,
    minHeight: 38,
    fontFamily: font.body,
    fontSize: 13,
    color: '#111827',
  },
  emptyCategoryResult: {
    marginTop: 6,
    marginBottom: 2,
    textAlign: 'center',
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaGrow: { flex: 1 },
  actionsRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#374151',
  },
  ctaDisabled: { opacity: 0.55 },
  ctaText: { fontFamily: font.emphasis, letterSpacing: track.ui, color: '#ffffff', fontSize: 17 },
  pressed: { opacity: 0.92 },
});
