import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { useAuth } from '@store/AuthContext';
import { updateAuthProfile } from '@api/users';
import { getUserFacingApiMessage } from '@api/userFacingError';
import {
  isValidNationalMobileDigits,
  nationalDigitsFromStoredPhone,
  nationalDigitsToE164,
} from '@lib/nigerianPhone';
import { font, lh, track } from '@theme/typography';
import { authLog } from '@lib/authDebug';

const PRIMARY = '#15803d';
const CARD_GREY = '#f3f4f6';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<MainStackParamList, 'OnboardingProfile'>;

export function OnboardingProfileScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { user, tokens, refreshUser, mergeAndPersistUser, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName?.trim() ?? '');
  const [phoneNational, setPhoneNational] = useState(() =>
    nationalDigitsFromStoredPhone(user?.phone?.trim() ?? ''),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);

  const onContinue = async () => {
    setError(null);
    const name = fullName.trim();
    if (!name) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidNationalMobileDigits(phoneNational)) {
      setError('Enter 10 digits after +234 (e.g. 810 020 1234 — starts with 7, 8, or 9).');
      return;
    }
    setPending(true);
    try {
      const saved = await updateAuthProfile(
        {
          fullName: name,
          phone: nationalDigitsToE164(phoneNational),
        },
        tokens?.accessToken,
      );
      let u = await mergeAndPersistUser(saved);
      const refreshed = await refreshUser();
      if (refreshed) {
        u = refreshed;
      }
      if (u?.roleSelected === false) {
        authLog('OnboardingProfile: → RoleSelection');
        navigation.replace('RoleSelection', {});
        return;
      }
      authLog('OnboardingProfile: → MainTabs');
      navigation.replace('MainTabs');
    } catch (e: unknown) {
      setError(getUserFacingApiMessage(e, 'Could not save your profile. Try again.'));
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
            <Pressable style={styles.backRow} onPress={() => logout()} hitSlop={12}>
              <Ionicons name="log-out-outline" size={22} color={PRIMARY} />
              <Text style={styles.backText}>Sign out</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.headline}>Let&apos;s get to know you</Text>
            <Text style={styles.subtitle}>
              Add your name and phone for orders, account security, and seller verification.
            </Text>

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              placeholder="Chinedu Okeke"
              placeholderTextColor="rgba(21,128,61,0.45)"
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.label}>Phone number</Text>
            <View style={styles.phoneRow}>
              <View style={styles.phonePrefix}>
                <Text style={styles.phonePrefixText}>+234</Text>
              </View>
              <TextInput
                style={[styles.input, styles.phoneInput]}
                placeholder="8100201234"
                placeholderTextColor="rgba(21,128,61,0.45)"
                keyboardType="phone-pad"
                maxLength={10}
                value={phoneNational}
                onChangeText={(t) => setPhoneNational(t.replace(/\D/g, '').slice(0, 10))}
              />
            </View>
            <Text style={styles.phoneHint}>Type only the 10-digit number after +234.</Text>

            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.pressed, pending && styles.ctaDisabled]}
              onPress={onContinue}
              disabled={pending}
            >
              <Text style={styles.ctaText}>{pending ? 'Saving…' : 'Continue'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20 },
  topBar: { marginBottom: 8 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backText: { fontFamily: font.emphasis, fontSize: 16, letterSpacing: track.ui, color: PRIMARY },
  card: {
    backgroundColor: CARD_GREY,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  headline: {
    fontFamily: font.display,
    fontSize: 26,
    lineHeight: lh(26, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    marginBottom: 20,
  },
  errorBanner: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
    marginBottom: 12,
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
  },
  input: {
    fontFamily: font.body,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.25)',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  phonePrefix: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.25)',
  },
  phonePrefixText: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: PRIMARY,
  },
  phoneInput: {
    flex: 1,
    minWidth: 0,
    marginBottom: 0,
  },
  phoneHint: {
    fontFamily: font.body,
    fontSize: 12,
    letterSpacing: track.body,
    lineHeight: lh(12),
    color: '#6b7280',
    marginBottom: 16,
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  ctaDisabled: { opacity: 0.55 },
  ctaText: { fontFamily: font.emphasis, letterSpacing: track.ui, color: '#ffffff', fontSize: 17 },
  pressed: { opacity: 0.92 },
});
