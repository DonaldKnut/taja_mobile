import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { getNotifications, markNotificationRead } from '@api/notifications';
import { font } from '@theme/typography';

export function SellerNotificationsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const q = useQuery({
    queryKey: ['sellerNotifications', tokens?.accessToken],
    queryFn: () => getNotifications({ accessToken: tokens?.accessToken, limit: 40 }),
    enabled: Boolean(tokens?.accessToken),
    refetchInterval: 15000,
  });
  const readM = useMutation({
    mutationFn: (id: string) => markNotificationRead(id, true, tokens?.accessToken),
    onSuccess: () => q.refetch(),
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(16, insets.top) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Notifications</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        {(q.data?.notifications ?? []).map((n) => (
          <Pressable key={n._id} style={styles.item} onPress={() => !n.read && void readM.mutate(n._id)}>
            <Text style={styles.itemTitle}>{n.title || 'Update'}</Text>
            <Text style={styles.itemText}>{n.message || ''}</Text>
            <Text style={styles.itemMeta}>{n.read ? 'Read' : 'Unread'}</Text>
          </Pressable>
        ))}
        {(q.data?.notifications?.length ?? 0) === 0 ? <Text style={styles.empty}>No notifications yet.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fixedHeader: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb', backgroundColor: '#F8F9F8' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { fontFamily: font.emphasis, color: '#14532d' },
  title: { fontFamily: font.display, fontSize: 26, marginBottom: 12, color: '#111827' },
  item: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 10, marginBottom: 8 },
  itemTitle: { fontFamily: font.emphasis, color: '#111827' },
  itemText: { fontFamily: font.body, color: '#4b5563', marginTop: 2 },
  itemMeta: { fontFamily: font.body, color: '#6b7280', marginTop: 4, fontSize: 12 },
  empty: { fontFamily: font.body, color: '#6b7280' },
});
