import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { getWalletBalance, getWalletTransactions, fundWallet } from '@api/wallet';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';

export function SellerWalletScreen() {
  const insets = useSafeAreaInsets();
  const { user, tokens } = useAuth();
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');

  const balanceQ = useQuery({
    queryKey: ['walletBalance', tokens?.accessToken],
    queryFn: () => getWalletBalance(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const txQ = useQuery({
    queryKey: ['walletTx', tokens?.accessToken],
    queryFn: () => getWalletTransactions({ accessToken: tokens?.accessToken, limit: 25 }),
    enabled: Boolean(tokens?.accessToken),
  });

  const available = useMemo(() => {
    const raw = Number(balanceQ.data?.availableBalance ?? balanceQ.data?.balance ?? 0);
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  }, [balanceQ.data]);
  const held = useMemo(() => {
    const raw = Number(balanceQ.data?.heldBalance ?? balanceQ.data?.escrowBalance ?? 0);
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  }, [balanceQ.data]);

  const fundMutation = useMutation({
    mutationFn: async (value: number) => fundWallet(value, tokens?.accessToken),
    onSuccess: async (data) => {
      if (data.paymentUrl) {
        showToast('Opening payment link...', 'info');
        await Linking.openURL(data.paymentUrl);
      } else {
        showToast('Funding initialized', 'success');
      }
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : 'Could not start wallet funding.';
      showToast(msg, 'error');
    },
  });

  const onFund = () => {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter a valid amount.', 'error');
      return;
    }
    fundMutation.mutate(Math.round(num));
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 16), paddingBottom: 20 + insets.bottom }]}>
        <Text style={styles.title}>Seller Wallet</Text>
        <Text style={styles.sub}>Balance, funding, and transaction history.</Text>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Available balance</Text>
          <Text style={styles.balanceValue}>₦{available.toLocaleString()}</Text>
          <Text style={styles.holdText}>Held in escrow: ₦{held.toLocaleString()}</Text>
          <Text style={styles.pointsText}>Reward points: {Math.max(0, Number((user as { rewardPoints?: number } | null)?.rewardPoints ?? 0))}</Text>
        </View>

        <View style={styles.fundCard}>
          <Text style={styles.sectionLabel}>Fund wallet</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="cash-outline" size={18} color="#6b7280" />
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="Enter amount (e.g. 2000)"
              placeholderTextColor="#9ca3af"
            />
          </View>
          <Pressable style={({ pressed }) => [styles.cta, pressed && styles.pressed]} onPress={onFund} disabled={fundMutation.isPending}>
            <Text style={styles.ctaText}>{fundMutation.isPending ? 'Starting...' : 'Fund wallet'}</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>Transactions</Text>
        <FlatList
          data={txQ.data ?? []}
          keyExtractor={(item, idx) => item._id || item.id || `tx-${idx}`}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <View style={styles.txRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.txTitle}>{item.description || item.type || 'Transaction'}</Text>
                <Text style={styles.txSub}>{item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}</Text>
              </View>
              <Text style={styles.txAmount}>₦{Math.round(Number(item.amount ?? 0)).toLocaleString()}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No transactions yet.</Text>}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  wrap: { flex: 1, paddingHorizontal: 20 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: lh(28, 1.2), letterSpacing: track.display, color: '#111827' },
  sub: { marginTop: 4, marginBottom: 16, fontFamily: font.body, fontSize: 14, color: '#6b7280' },
  balanceCard: { backgroundColor: FOREST, borderRadius: 18, padding: 18, marginBottom: 14 },
  balanceLabel: { fontFamily: font.body, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  balanceValue: { marginTop: 6, fontFamily: font.display, fontSize: 30, color: '#ffffff' },
  holdText: { marginTop: 8, fontFamily: font.body, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  pointsText: { marginTop: 4, fontFamily: font.body, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  fundCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 14, padding: 12, marginBottom: 14 },
  sectionLabel: { fontFamily: font.emphasis, fontSize: 13, letterSpacing: track.label, color: '#6b7280', marginBottom: 8 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 10 },
  input: { flex: 1, paddingVertical: 10, fontFamily: font.body, color: '#111827' },
  cta: { marginTop: 10, borderRadius: 12, backgroundColor: FOREST, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  ctaText: { fontFamily: font.emphasis, color: '#fff', fontSize: 15 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, marginBottom: 8 },
  txTitle: { fontFamily: font.emphasis, fontSize: 14, color: '#111827' },
  txSub: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: '#6b7280' },
  txAmount: { fontFamily: font.emphasis, fontSize: 13, color: FOREST },
  empty: { fontFamily: font.body, fontSize: 13, color: '#6b7280' },
  pressed: { opacity: 0.92 },
});

