import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { getMyShop, updateShop } from '@api/shops';
import { uploadAsset } from '@api/seller';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';

type SocialKeys = 'instagram' | 'tiktok' | 'whatsapp' | 'twitter' | 'facebook' | 'website' | 'youtube' | 'linkedin';
const SOCIAL_FIELDS: SocialKeys[] = [
  'instagram',
  'tiktok',
  'whatsapp',
  'twitter',
  'facebook',
  'website',
  'youtube',
  'linkedin',
];

export function SellerShopProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const { showToast } = useToast();
  const [logoUri, setLogoUri] = useState<string>('');
  const [bannerUri, setBannerUri] = useState<string>('');
  const [shopName, setShopName] = useState('');
  const [description, setDescription] = useState('');
  const [returnPolicy, setReturnPolicy] = useState('');
  const [responseTime, setResponseTime] = useState('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  const shopQ = useQuery({
    queryKey: ['sellerShopProfile', tokens?.accessToken],
    queryFn: () => getMyShop(),
    enabled: Boolean(tokens?.accessToken),
  });

  useEffect(() => {
    const shop = shopQ.data;
    if (!shop) return;
    setShopName(String(shop.shopName ?? ''));
    setDescription(String(shop.description ?? ''));
    setReturnPolicy(String((shop.settings as { returnPolicy?: string } | undefined)?.returnPolicy ?? ''));
    setResponseTime(String((shop.settings as { responseTime?: string } | undefined)?.responseTime ?? ''));
    setSocialLinks((shop.socialLinks as Record<string, string>) ?? {});
    setLogoUri(String(shop.logo ?? ''));
    setBannerUri(String(shop.banner ?? ''));
  }, [shopQ.data]);

  const onPickImage = async (type: 'logo' | 'banner') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      showToast('Photo permission needed.', 'error');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: type === 'logo',
      aspect: type === 'logo' ? [1, 1] : [16, 9],
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    const uploaded = await uploadAsset(result.assets[0].uri, type, tokens?.accessToken);
    if (type === 'logo') setLogoUri(uploaded.url);
    if (type === 'banner') setBannerUri(uploaded.url);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const id = String(shopQ.data?._id ?? '');
      if (!id) throw new Error('Shop ID not found.');
      await updateShop(
        id,
        {
          shopName: shopName.trim() || undefined,
          description: description.trim() || undefined,
          logo: logoUri || undefined,
          banner: bannerUri || undefined,
          socialLinks,
          settings: {
            returnPolicy: returnPolicy.trim() || undefined,
            responseTime: responseTime.trim() || undefined,
          },
        },
        tokens?.accessToken,
      );
    },
    onSuccess: () => showToast('Shop profile saved', 'success'),
    onError: (e: unknown) => showToast(e instanceof Error ? e.message : 'Could not save shop profile.', 'error'),
  });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Shop Profile</Text>
        <Text style={styles.sub}>Edit branding, social links, and response settings.</Text>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 96 + insets.bottom }}
      >
        {shopQ.isLoading ? <ActivityIndicator color={FOREST} /> : null}

        <Text style={styles.label}>Shop name</Text>
        <View style={styles.inputRow}>
          <Ionicons name="storefront-outline" size={16} color="#14532d" />
          <TextInput value={shopName} onChangeText={setShopName} style={styles.inputInline} placeholder="Shop name" placeholderTextColor="#9ca3af" />
        </View>

        <Text style={styles.label}>Description</Text>
        <View style={[styles.inputRow, styles.inputRowTop]}>
          <Ionicons name="document-text-outline" size={16} color="#14532d" style={styles.topIcon} />
          <TextInput
            value={description}
            onChangeText={setDescription}
            style={[styles.inputInline, styles.multiline]}
            placeholder="Describe your shop"
            placeholderTextColor="#9ca3af"
            multiline
          />
        </View>

        <View style={styles.imgRow}>
          <Pressable style={styles.imgCard} onPress={() => void onPickImage('logo')}>
            {logoUri ? <Image source={{ uri: resolveMediaUrl(logoUri) || logoUri }} style={styles.logo} /> : <Ionicons name="image-outline" size={24} color={FOREST} />}
            <Text style={styles.imgLabel}>Logo</Text>
          </Pressable>
          <Pressable style={styles.imgCard} onPress={() => void onPickImage('banner')}>
            {bannerUri ? <Image source={{ uri: resolveMediaUrl(bannerUri) || bannerUri }} style={styles.banner} /> : <Ionicons name="images-outline" size={24} color={FOREST} />}
            <Text style={styles.imgLabel}>Banner</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>Social links</Text>
        {SOCIAL_FIELDS.map((key) => (
          <View key={key}>
            <Text style={styles.label}>{key}</Text>
            <View style={styles.inputRow}>
              <Ionicons name={socialIconName(key)} size={16} color="#14532d" />
              <TextInput
                value={socialLinks[key] || ''}
                onChangeText={(t) => setSocialLinks((prev) => ({ ...prev, [key]: t }))}
                style={styles.inputInline}
                placeholder={`${key} URL or handle`}
                placeholderTextColor="#9ca3af"
                autoCapitalize="none"
              />
            </View>
          </View>
        ))}

        <Text style={styles.section}>Settings</Text>
        <Text style={styles.label}>Return policy</Text>
        <View style={[styles.inputRow, styles.inputRowTop]}>
          <Ionicons name="document-lock-outline" size={16} color="#14532d" style={styles.topIcon} />
          <TextInput value={returnPolicy} onChangeText={setReturnPolicy} style={[styles.inputInline, styles.multiline]} multiline />
        </View>
        <Text style={styles.label}>Response time</Text>
        <View style={styles.inputRow}>
          <Ionicons name="time-outline" size={16} color="#14532d" />
          <TextInput value={responseTime} onChangeText={setResponseTime} style={styles.inputInline} placeholder="e.g. within 2 hours" />
        </View>

      </ScrollView>
      <View style={[styles.fixedFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]} onPress={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          <Text style={styles.saveText}>{saveMutation.isPending ? 'Saving...' : 'Save shop profile'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function socialIconName(key: SocialKeys): React.ComponentProps<typeof Ionicons>['name'] {
  if (key === 'instagram') return 'logo-instagram';
  if (key === 'tiktok') return 'musical-notes-outline';
  if (key === 'whatsapp') return 'logo-whatsapp';
  if (key === 'twitter') return 'logo-twitter';
  if (key === 'facebook') return 'logo-facebook';
  if (key === 'website') return 'globe-outline';
  if (key === 'youtube') return 'logo-youtube';
  return 'briefcase-outline';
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
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { fontFamily: font.emphasis, color: '#14532d' },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: lh(28, 1.2), letterSpacing: track.display, color: '#111827' },
  sub: { marginTop: 4, marginBottom: 14, fontFamily: font.body, fontSize: 14, color: '#6b7280' },
  section: { marginTop: 16, marginBottom: 8, fontFamily: font.emphasis, fontSize: 13, letterSpacing: track.label, color: '#6b7280' },
  label: { marginTop: 8, marginBottom: 5, fontFamily: font.emphasis, fontSize: 12, color: '#14532d' },
  inputRow: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputRowTop: { alignItems: 'flex-start' },
  topIcon: { marginTop: 12 },
  inputInline: { flex: 1, color: '#111827', fontFamily: font.body, paddingVertical: 10 },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  imgRow: { marginTop: 10, flexDirection: 'row', gap: 10 },
  imgCard: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#fff', padding: 10, alignItems: 'center', gap: 8 },
  logo: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#e5e7eb' },
  banner: { width: '100%', height: 70, borderRadius: 8, backgroundColor: '#e5e7eb' },
  imgLabel: { fontFamily: font.emphasis, fontSize: 12, color: '#374151' },
  saveBtn: { marginTop: 18, borderRadius: 14, backgroundColor: FOREST, alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  saveText: { fontFamily: font.emphasis, color: '#fff', fontSize: 15 },
  fixedFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  pressed: { opacity: 0.92 },
});

