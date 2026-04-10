import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { getOrders } from '@api/orders';
import { getMyShop } from '@api/shops';
import { font } from '@theme/typography';

export function SellerLogisticsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const ordersQ = useQuery({
    queryKey: ['sellerLogisticsOrders', tokens?.accessToken],
    queryFn: () => getOrders({ role: 'seller', limit: 20, accessToken: tokens?.accessToken }),
    enabled: Boolean(tokens?.accessToken),
  });
  const shopQ = useQuery({
    queryKey: ['sellerLogisticsShop', tokens?.accessToken],
    queryFn: () => getMyShop(),
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Logistics</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        <View style={styles.card}>
          <Text style={styles.h}>Delivery configuration</Text>
          <Text style={styles.p}>Configure shop delivery settings from shop profile for now.</Text>
          <Pressable style={styles.btn}>
            <Text style={styles.btnText}>Open Shop Profile</Text>
          </Pressable>
          <Text style={styles.meta}>Shop: {String(shopQ.data?.shopName || 'Not found')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.h}>Recent shipment orders</Text>
          {(ordersQ.data?.orders ?? []).slice(0, 8).map((o) => (
            <Text key={o._id} style={styles.item}>#{o.orderNumber || o._id.slice(-8)} · {o.status}</Text>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fixedHeader: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb', backgroundColor: '#F8F9F8' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { fontFamily: font.emphasis, color: '#14532d' },
  title: { fontFamily: font.display, fontSize: 26, marginBottom: 12, color: '#111827' },
  card: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 12, marginBottom: 12 },
  h: { fontFamily: font.emphasis, color: '#111827', marginBottom: 4 },
  p: { fontFamily: font.body, color: '#6b7280', fontSize: 13, marginBottom: 8 },
  item: { fontFamily: font.body, color: '#374151', marginTop: 4 },
  meta: { fontFamily: font.body, color: '#6b7280', marginTop: 8, fontSize: 12 },
  btn: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  btnText: { fontFamily: font.emphasis, color: '#374151', fontSize: 12 },
});
