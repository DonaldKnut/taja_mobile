import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { updateUserMe } from '@api/users';
import { font } from '@theme/typography';

export function SellerSettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user, tokens, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const updateM = useMutation({
    mutationFn: () => updateUserMe({ fullName: fullName.trim(), phone: phone.trim() }, tokens?.accessToken),
    onSuccess: () => refreshUser(),
  });
  return (
    <View style={{ flex: 1, backgroundColor: '#F8F9F8' }}>
      <View style={[styles.fixedHeader, { paddingTop: Math.max(16, insets.top) }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={18} color="#14532d" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 12, paddingBottom: 100 }}>
        <View style={styles.card}>
          <Text style={styles.label}>Full name</Text>
          <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
          <Text style={styles.label}>Phone</Text>
          <TextInput value={phone} onChangeText={setPhone} style={styles.input} />
          <Pressable style={styles.btn} onPress={() => void updateM.mutate()} disabled={updateM.isPending}>
            <Text style={styles.btnText}>{updateM.isPending ? 'Saving...' : 'Save settings'}</Text>
          </Pressable>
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
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12 },
  label: { fontFamily: font.emphasis, color: '#374151', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, marginBottom: 10, fontFamily: font.body },
  btn: { backgroundColor: '#14532d', borderRadius: 999, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontFamily: font.emphasis },
});
