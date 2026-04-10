import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { createSellerCategory, getSellerCategories } from '@api/seller';
import { font } from '@theme/typography';

export function SellerCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const categoriesQ = useQuery({
    queryKey: ['sellerCategoriesManage', tokens?.accessToken],
    queryFn: () => getSellerCategories(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const createM = useMutation({
    mutationFn: () => createSellerCategory({ name: name.trim() }, tokens?.accessToken),
    onSuccess: async () => {
      setName('');
      await categoriesQ.refetch();
      showToast('Category created', 'success');
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Categories</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        <View style={styles.card}>
          <TextInput value={name} onChangeText={setName} placeholder="New category name" style={styles.input} />
          <Pressable style={styles.btn} onPress={() => void createM.mutate()} disabled={!name.trim() || createM.isPending}>
            <Text style={styles.btnText}>{createM.isPending ? 'Creating...' : 'Create category'}</Text>
          </Pressable>
        </View>
        {(categoriesQ.data ?? []).map((c) => (
          <View key={c._id} style={styles.row}>
            <Text style={styles.name}>{c.name}</Text>
            <Text style={styles.sub}>{c.slug || c._id}</Text>
          </View>
        ))}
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
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, marginBottom: 8, fontFamily: font.body },
  btn: { backgroundColor: '#14532d', borderRadius: 999, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontFamily: font.emphasis },
  row: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', padding: 10, marginBottom: 8 },
  name: { fontFamily: font.emphasis, color: '#111827' },
  sub: { fontFamily: font.body, color: '#6b7280', marginTop: 2, fontSize: 12 },
});
