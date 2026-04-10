import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';
const MINT_SOFT = '#c8e6c9';

export function WalletScreen() {
  const insets = useSafeAreaInsets();
  const bottomPad = 100 + insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top, 16), paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Wallet</Text>
        <Text style={styles.subtitle}>Balances, cards, and payouts in one place.</Text>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Available balance</Text>
          <Text style={styles.balanceValue}>₦ —</Text>
          <Text style={styles.balanceHint}>Connect your account to see live balances.</Text>
        </View>

        <Text style={styles.section}>Quick actions</Text>
        <View style={styles.row}>
          <Pressable style={({ pressed }) => [styles.action, pressed && styles.pressed]} disabled>
            <Ionicons name="add-circle-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Add money</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.action, pressed && styles.pressed]} disabled>
            <Ionicons name="arrow-up-circle-outline" size={24} color={FOREST} />
            <Text style={styles.actionText}>Withdraw</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { marginTop: 20 }]}>
          <Ionicons name="shield-checkmark-outline" size={22} color={FOREST} style={{ marginBottom: 8 }} />
          <Text style={styles.cardTitle}>Secure payments</Text>
          <Text style={styles.cardBody}>
            Taja keeps checkout and seller payouts protected. Wallet features will roll out as your backend is wired up.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 20 },
  title: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.2),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 20,
  },
  balanceCard: {
    backgroundColor: FOREST,
    borderRadius: 20,
    padding: 22,
    marginBottom: 24,
  },
  balanceLabel: {
    fontFamily: font.body,
    fontSize: 13,
    letterSpacing: track.body,
    color: 'rgba(255,255,255,0.85)',
    marginBottom: 6,
  },
  balanceValue: {
    fontFamily: font.display,
    fontSize: 32,
    letterSpacing: track.display,
    color: '#ffffff',
    marginBottom: 8,
  },
  balanceHint: {
    fontFamily: font.body,
    fontSize: 12,
    letterSpacing: track.body,
    color: 'rgba(255,255,255,0.7)',
  },
  section: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.title,
    color: '#111827',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  actionText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: FOREST,
  },
  card: {
    backgroundColor: MINT_SOFT,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(27,48,34,0.12)',
  },
  cardTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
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
  pressed: { opacity: 0.92 },
});
