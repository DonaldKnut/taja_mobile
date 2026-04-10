import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { useAuth } from '@store/AuthContext';
import { selectUserRole } from '@api/users';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';
const CARD_GREY = '#f3f4f6';

type Props = NativeStackScreenProps<MainStackParamList, 'RoleSelection'>;

export function RoleSelectionScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { tokens, refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<'buyer' | 'seller-shop' | 'seller-skip' | null>(null);

  const run = async (mode: 'buyer' | 'seller-shop' | 'seller-skip') => {
    setError(null);
    setPending(mode);
    try {
      if (mode === 'buyer') {
        await selectUserRole('buyer', tokens?.accessToken);
        await refreshUser();
        navigation.replace('MainTabs');
        return;
      }
      await selectUserRole('seller', tokens?.accessToken);
      await refreshUser();
      if (mode === 'seller-shop') {
        navigation.replace('ShopSetup');
      } else {
        navigation.replace('MainTabs');
      }
    } catch (e: unknown) {
      setError(getUserFacingApiMessage(e, 'Could not save your choice. Try again.'));
    } finally {
      setPending(null);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top, 16), paddingBottom: 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.headline}>How will you use Taja?</Text>
        <Text style={styles.subtitle}>You can focus on shopping or start selling — change later if needed.</Text>

        {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          onPress={() => run('buyer')}
          disabled={pending != null}
        >
          <View style={styles.cardIcon}>
            <Ionicons name="bag-handle-outline" size={28} color={PRIMARY} />
          </View>
          <Text style={styles.cardTitle}>I&apos;m a buyer</Text>
          <Text style={styles.cardBody}>Browse markets, track orders, and shop trusted sellers.</Text>
          {pending === 'buyer' ? <Text style={styles.working}>Saving…</Text> : null}
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.card, styles.cardSeller, pressed && styles.pressed]}
          onPress={() => run('seller-shop')}
          disabled={pending != null}
        >
          <View style={styles.cardIcon}>
            <Ionicons name="storefront-outline" size={28} color={PRIMARY} />
          </View>
          <Text style={styles.cardTitle}>Launch your shop</Text>
          <Text style={styles.cardBody}>Set up your storefront now (name, business details, policies).</Text>
          {pending === 'seller-shop' ? <Text style={styles.working}>Saving…</Text> : null}
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          onPress={() => run('seller-skip')}
          disabled={pending != null}
        >
          <View style={styles.linkInner}>
            <Text style={styles.linkText}>Skip for now — explore as a seller</Text>
            <Ionicons name="arrow-forward" size={18} color={PRIMARY} style={styles.linkArrow} />
          </View>
          {pending === 'seller-skip' ? <Text style={styles.working}>Saving…</Text> : null}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  scroll: { paddingHorizontal: 20 },
  headline: {
    fontFamily: font.display,
    fontSize: 26,
    lineHeight: lh(26, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    marginBottom: 20,
  },
  errorBanner: {
    fontFamily: font.body,
    color: '#b91c1c',
    marginBottom: 12,
  },
  card: {
    backgroundColor: CARD_GREY,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardSeller: {
    borderColor: 'rgba(21,128,61,0.35)',
  },
  cardIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: font.emphasis,
    fontSize: 18,
    letterSpacing: track.ui,
    color: '#111827',
    marginBottom: 6,
  },
  cardBody: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
  },
  linkRow: { paddingVertical: 16, alignItems: 'center' },
  linkInner: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  linkText: {
    fontFamily: font.emphasis,
    fontSize: 15,
    letterSpacing: track.ui,
    color: PRIMARY,
    textAlign: 'center',
  },
  linkArrow: { marginTop: 2 },
  working: { fontFamily: font.body, fontSize: 13, color: PRIMARY, marginTop: 8 },
  pressed: { opacity: 0.92 },
});
