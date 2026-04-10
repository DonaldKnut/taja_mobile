import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { getOrders } from '@api/orders';
import { font } from '@theme/typography';

export function SellerPurchasesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const q = useQuery({
    queryKey: ['sellerPurchases', tokens?.accessToken],
    queryFn: () => getOrders({ role: 'buyer', limit: 20, accessToken: tokens?.accessToken }),
    enabled: Boolean(tokens?.accessToken),
  });
  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(16, insets.top) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Purchases</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        {(q.data?.orders ?? []).map((o) => (
          <Text key={o._id} style={styles.item}>#{o.orderNumber || o._id.slice(-8)} · {o.status}</Text>
        ))}
        {(q.data?.orders?.length ?? 0) === 0 ? <Text style={styles.empty}>No purchases yet.</Text> : null}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  fixedHeader: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb', backgroundColor: '#F8F9F8' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { fontFamily: font.emphasis, color: '#14532d' },
  title: { fontFamily: font.display, fontSize: 26, marginBottom: 12, color: '#111827' },
  item: { fontFamily: font.body, color: '#374151', marginBottom: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 10 },
  empty: { fontFamily: font.body, color: '#6b7280' },
});
