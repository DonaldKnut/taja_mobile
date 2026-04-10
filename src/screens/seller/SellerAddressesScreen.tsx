import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { createAddress, deleteAddress, listAddresses } from '@api/addresses';
import { font } from '@theme/typography';

export function SellerAddressesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { tokens } = useAuth();
  const [line, setLine] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const q = useQuery({
    queryKey: ['sellerAddresses', tokens?.accessToken],
    queryFn: () => listAddresses(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken),
  });
  const addM = useMutation({
    mutationFn: () => createAddress({ addressLine1: line, city, state }, tokens?.accessToken),
    onSuccess: async () => {
      setLine('');
      setCity('');
      setState('');
      await q.refetch();
    },
  });
  const delM = useMutation({
    mutationFn: (id: string) => deleteAddress(id, tokens?.accessToken),
    onSuccess: async () => q.refetch(),
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(16, insets.top) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Addresses</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        <View style={styles.card}>
          <TextInput value={line} onChangeText={setLine} placeholder="Address line" style={styles.input} />
          <TextInput value={city} onChangeText={setCity} placeholder="City" style={styles.input} />
          <TextInput value={state} onChangeText={setState} placeholder="State" style={styles.input} />
          <Pressable style={styles.btn} onPress={() => void addM.mutate()} disabled={!line.trim()}>
            <Text style={styles.btnText}>Add address</Text>
          </Pressable>
        </View>
        {(q.data ?? []).map((a) => (
          <View key={a._id || a.id} style={styles.row}>
            <Text style={styles.line}>{a.addressLine1}</Text>
            <Text style={styles.sub}>{a.city} {a.state}</Text>
            <Pressable onPress={() => a._id && void delM.mutate(a._id)}>
              <Text style={styles.del}>Delete</Text>
            </Pressable>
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
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, marginBottom: 8, fontFamily: font.body },
  btn: { backgroundColor: '#14532d', borderRadius: 999, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontFamily: font.emphasis },
  row: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 10, marginBottom: 8 },
  line: { fontFamily: font.emphasis, color: '#111827' },
  sub: { fontFamily: font.body, color: '#6b7280', fontSize: 12, marginTop: 2 },
  del: { fontFamily: font.emphasis, color: '#b91c1c', marginTop: 6, fontSize: 12 },
});
