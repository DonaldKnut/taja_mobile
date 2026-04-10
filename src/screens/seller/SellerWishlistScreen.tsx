import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { getWishlist, removeWishlist } from '@api/wishlist';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font } from '@theme/typography';

export function SellerWishlistScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const q = useQuery({
    queryKey: ['sellerWishlist', tokens?.accessToken],
    queryFn: () => getWishlist(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const m = useMutation({
    mutationFn: (id: string) => removeWishlist(id, tokens?.accessToken),
    onSuccess: () => q.refetch(),
  });
  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(16, insets.top) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Wishlist</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        {(q.data ?? []).map((i) => (
          <View key={i._id || i.productId} style={styles.row}>
            {i.images?.[0] ? <Image source={{ uri: resolveMediaUrl(i.images[0]) || i.images[0] }} style={styles.thumb} /> : <View style={styles.thumb} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{i.title || 'Item'}</Text>
              <Text style={styles.sub}>₦{Math.round(Number(i.price || 0)).toLocaleString()}</Text>
            </View>
            <Pressable onPress={() => i.productId && void m.mutate(i.productId)}>
              <Text style={styles.del}>Remove</Text>
            </Pressable>
          </View>
        ))}
        {(q.data?.length ?? 0) === 0 ? <Text style={styles.sub}>No wishlist items.</Text> : null}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  fixedHeader: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb', backgroundColor: '#F8F9F8' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { fontFamily: font.emphasis, color: '#14532d' },
  title: { fontFamily: font.display, fontSize: 26, marginBottom: 12, color: '#111827' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 10, marginBottom: 8 },
  thumb: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#f3f4f6' },
  name: { fontFamily: font.emphasis, color: '#111827' },
  sub: { fontFamily: font.body, color: '#6b7280', fontSize: 12 },
  del: { fontFamily: font.emphasis, color: '#b91c1c', fontSize: 12 },
});
