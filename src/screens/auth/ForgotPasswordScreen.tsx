import React, { useState } from 'react';
import {
  Alert,
  Image,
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
import { useMutation } from '@tanstack/react-query';
import { requestPasswordReset } from '@api/auth';
import { getUserFacingApiMessage } from '@api/userFacingError';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';
const CARD_GREY = '#f3f4f6';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);

  const mutation = useMutation({
    mutationFn: () => requestPasswordReset(email.trim()),
    onSuccess: () => {
      Alert.alert(
        'Check your email',
        'If an account exists for this address, we sent a link to reset your password.',
        [{ text: 'OK', onPress: () => navigation.navigate('Login') }],
      );
    },
    onError: (err: unknown) => {
      setError(
        getUserFacingApiMessage(err, 'Could not send the reset email. Try again later.'),
      );
    },
  });

  const disabled = mutation.isPending || !email.trim();

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
            <Pressable
              style={styles.backRow}
              onPress={() => navigation.goBack()}
              hitSlop={12}
            >
              <Ionicons name="chevron-back" size={22} color={PRIMARY} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Image
              source={require('../../../assets/taja.png')}
              style={styles.logo}
              resizeMode="contain"
            />

            <Text style={styles.headline}>Forgot password?</Text>
            <Text style={styles.subtitle}>
              Enter the email you used on Taja. If an account exists, we&apos;ll send a password reset link.
            </Text>

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.underlineInput}
                placeholder="you@example.com"
                placeholderTextColor="rgba(21,128,61,0.45)"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <View style={styles.underline} />
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.cta,
                pressed && styles.pressed,
                disabled && styles.ctaDisabled,
              ]}
              onPress={() => mutation.mutate()}
              disabled={disabled}
            >
              <Text style={styles.ctaText}>
                {mutation.isPending ? 'Sending…' : 'Send reset link'}
              </Text>
              <View style={styles.ctaIcon}>
                <Text style={styles.ctaChevron}>›</Text>
              </View>
            </Pressable>

            <Pressable style={styles.backToLogin} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.backToLoginText}>Back to sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    marginBottom: 8,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  backText: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: PRIMARY,
  },
  card: {
    backgroundColor: CARD_GREY,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 28,
  },
  logo: {
    height: 40,
    width: 220,
    alignSelf: 'center',
    marginBottom: 24,
  },
  headline: {
    fontFamily: font.display,
    fontSize: 26,
    lineHeight: lh(26, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    textAlign: 'center',
    marginBottom: 24,
  },
  errorBanner: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
    textAlign: 'center',
    marginBottom: 12,
  },
  field: {
    marginBottom: 24,
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
  },
  underlineInput: {
    fontFamily: font.body,
    fontSize: 16,
    letterSpacing: track.ui,
    lineHeight: lh(16),
    color: PRIMARY,
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  underline: {
    height: 2,
    backgroundColor: PRIMARY,
    borderRadius: 1,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 28,
    paddingRight: 6,
    minHeight: 56,
    marginTop: 4,
  },
  ctaText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: '#ffffff',
    fontSize: 17,
  },
  ctaIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaChevron: {
    fontFamily: font.light,
    color: '#ffffff',
    fontSize: 28,
    marginTop: -2,
  },
  ctaDisabled: {
    opacity: 0.5,
  },
  backToLogin: {
    marginTop: 24,
    alignSelf: 'center',
  },
  backToLoginText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: PRIMARY,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.92,
  },
});
