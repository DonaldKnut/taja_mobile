import React from 'react';
import { FlatList, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { getMyReferralSummary, getReferredUsers } from '@api/referrals';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';

export function SellerReferralsScreen() {
  const insets = useSafeAreaInsets();
  const { tokens } = useAuth();
  const { showToast } = useToast();

  const summaryQ = useQuery({
    queryKey: ['referralsSummary', tokens?.accessToken],
    queryFn: () => getMyReferralSummary(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const usersQ = useQuery({
    queryKey: ['referredUsers', tokens?.accessToken],
    queryFn: () => getReferredUsers(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });

  const code = summaryQ.data?.referralCode?.trim() || '—';
  const link = summaryQ.data?.referralLink?.trim() || '';

  const onCopy = async (value: string, label: string) => {
    if (!value.trim()) return;
    await Clipboard.setStringAsync(value);
    showToast(`${label} copied`, 'success');
  };

  const onShare = async () => {
    if (!link) return;
    await Share.share({ message: `Join me on Taja: ${link}`, url: link });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.scroll, { paddingTop: Math.max(insets.top, 16), paddingBottom: 22 + insets.bottom }]}>
        <Text style={styles.title}>Referrals</Text>
        <Text style={styles.sub}>Share your code and track referral rewards.</Text>

        <View style={styles.codeCard}>
          <Text style={styles.cardLabel}>Referral code</Text>
          <Text style={styles.codeValue}>{code}</Text>
          <View style={styles.row}>
            <Pressable style={styles.btn} onPress={() => void onCopy(code, 'Referral code')}>
              <Ionicons name="copy-outline" size={16} color={FOREST} />
              <Text style={styles.btnText}>Copy code</Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={() => void onCopy(link, 'Referral link')} disabled={!link}>
              <Ionicons name="link-outline" size={16} color={FOREST} />
              <Text style={styles.btnText}>Copy link</Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={() => void onShare()} disabled={!link}>
              <Ionicons name="share-social-outline" size={16} color={FOREST} />
              <Text style={styles.btnText}>Share</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{Math.max(0, Number(summaryQ.data?.referredUsers ?? 0))}</Text>
            <Text style={styles.statLabel}>Referred users</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>₦{Math.max(0, Number(summaryQ.data?.earned ?? 0)).toLocaleString()}</Text>
            <Text style={styles.statLabel}>Earned</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>₦{Math.max(0, Number(summaryQ.data?.pending ?? 0)).toLocaleString()}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
        </View>

        <Text style={styles.section}>Referred users</Text>
        <FlatList
          data={usersQ.data ?? []}
          keyExtractor={(item, idx) => item._id || item.id || `u-${idx}`}
          scrollEnabled={false}
          renderItem={({ item }) => (
            <View style={styles.userRow}>
              <Ionicons name="person-circle-outline" size={24} color={FOREST} />
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{item.fullName || item.email || 'User'}</Text>
                <Text style={styles.userSub}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</Text>
              </View>
              <Text style={styles.userStatus}>{(item.status || 'joined').toUpperCase()}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No referred users yet.</Text>}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  scroll: { flex: 1, paddingHorizontal: 20 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: lh(28, 1.2), letterSpacing: track.display, color: '#111827' },
  sub: { marginTop: 4, marginBottom: 16, fontFamily: font.body, fontSize: 14, color: '#6b7280' },
  codeCard: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 16, padding: 14 },
  cardLabel: { fontFamily: font.body, fontSize: 12, color: '#6b7280' },
  codeValue: { marginTop: 4, fontFamily: font.display, fontSize: 24, color: FOREST, letterSpacing: track.display },
  row: { marginTop: 12, flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#fff' },
  btnText: { fontFamily: font.emphasis, fontSize: 12, color: FOREST },
  statsRow: { marginTop: 12, flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 14, padding: 10 },
  statValue: { fontFamily: font.display, fontSize: 18, color: '#111827' },
  statLabel: { marginTop: 3, fontFamily: font.body, fontSize: 11, color: '#6b7280' },
  section: { marginTop: 18, marginBottom: 8, fontFamily: font.emphasis, fontSize: 13, letterSpacing: track.label, color: '#6b7280' },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', marginBottom: 8 },
  userName: { fontFamily: font.emphasis, fontSize: 14, color: '#111827' },
  userSub: { marginTop: 2, fontFamily: font.body, fontSize: 12, color: '#6b7280' },
  userStatus: { fontFamily: font.emphasis, fontSize: 10, color: '#14532d' },
  empty: { fontFamily: font.body, fontSize: 13, color: '#6b7280', marginTop: 8 },
});

