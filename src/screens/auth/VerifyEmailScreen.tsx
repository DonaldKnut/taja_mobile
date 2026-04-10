import React, { useState } from 'react';
import {
  Alert,
  Image,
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
import { resendVerificationEmail, verifyEmail } from '@api/auth';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { useAuth } from '@store/AuthContext';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { DigitText } from '@components/DigitText';
import { font, lh, track } from '@theme/typography';
import { authLog, authLogUser } from '@lib/authDebug';

const PRIMARY = '#15803d';
const MINT = '#d1fae5';
const CARD_GREY = '#f3f4f6';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyEmail'>;

export function VerifyEmailScreen({ navigation, route }: Props) {
  const { email } = route.params;
  const { setAuth } = useAuth();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [sentHint, setSentHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);

  const verifyMutation = useMutation({
    mutationFn: () => verifyEmail(email, code.trim()),
    onSuccess: async (data) => {
      authLogUser('verify-email: success', data.user);
      await setAuth(data);
      authLog('verify-email: setAuth done');
    },
    onError: (err: unknown) => {
      setError(
        getUserFacingApiMessage(err, "That code didn't work. Check your email and try again."),
      );
    },
  });

  const resend = useMutation({
    mutationFn: () => resendVerificationEmail(email),
    onSuccess: () => {
      setSentHint('We sent a new code to your email.');
      Alert.alert('Email sent', 'Check your inbox for a fresh verification code.');
    },
    onError: (err: unknown) => {
      Alert.alert(
        'Resend failed',
        getUserFacingApiMessage(err, 'Could not resend right now. Try again in a few minutes.'),
      );
    },
  });

  const onCodeChange = (t: string) => {
    const digits = t.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    setError(null);
  };

  const onVerify = () => {
    if (code.trim().length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setError(null);
    verifyMutation.mutate();
  };

  const verifyDisabled = verifyMutation.isPending || code.trim().length !== 6;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
          <Pressable
            style={styles.backRow}
            onPress={() => navigation.navigate('Login')}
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

          <View style={styles.iconCircle}>
            <Ionicons name="mail-outline" size={40} color={PRIMARY} />
          </View>

          <Text style={styles.headline}>Verify your email</Text>
          <Text style={styles.subtitle}>Enter the 6-digit code we sent to</Text>
          <DigitText style={styles.emailHighlight}>{email}</DigitText>

          {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

          <Text style={styles.label}>Verification code</Text>
          <TextInput
            style={styles.codeInput}
            placeholder="000000"
            placeholderTextColor="rgba(21,128,61,0.35)"
            keyboardType="number-pad"
            maxLength={6}
            value={code}
            onChangeText={onCodeChange}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
          />

          <Pressable
            style={({ pressed }) => [
              styles.cta,
              pressed && styles.pressed,
              verifyDisabled && styles.ctaDisabled,
            ]}
            onPress={onVerify}
            disabled={verifyDisabled}
          >
            <Text style={styles.ctaText}>
              {verifyMutation.isPending ? 'Verifying…' : 'Verify & continue'}
            </Text>
          </Pressable>

          {sentHint ? <Text style={styles.hint}>{sentHint}</Text> : null}

          <Pressable
            style={({ pressed }) => [styles.btnMint, pressed && styles.pressed]}
            onPress={() => resend.mutate()}
            disabled={resend.isPending}
          >
            <Text style={styles.btnMintText}>
              {resend.isPending ? 'Sending…' : 'Resend verification email'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondary}
            onPress={() => navigation.replace('Register')}
          >
            <Text style={styles.secondaryText}>Wrong email? Go back and edit</Text>
          </Pressable>

          <Pressable style={styles.secondary} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.secondaryBold}>Back to sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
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
    paddingBottom: 32,
    alignItems: 'stretch',
  },
  logo: {
    height: 36,
    width: 200,
    alignSelf: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: MINT,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    alignSelf: 'center',
  },
  headline: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    textAlign: 'center',
  },
  emailHighlight: {
    fontFamily: font.emphasis,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.ui,
    color: PRIMARY,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  errorBanner: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
    textAlign: 'center',
    marginBottom: 12,
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  codeInput: {
    fontFamily: font.emphasis,
    fontSize: 28,
    letterSpacing: 8,
    color: '#111827',
    textAlign: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: PRIMARY,
    marginBottom: 20,
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  ctaDisabled: {
    opacity: 0.5,
  },
  ctaText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: '#ffffff',
    fontSize: 17,
  },
  hint: {
    fontFamily: font.body,
    fontSize: 13,
    letterSpacing: track.body,
    color: PRIMARY,
    marginBottom: 12,
    textAlign: 'center',
  },
  btnMint: {
    width: '100%',
    backgroundColor: MINT,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnMintText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: PRIMARY,
    fontSize: 16,
  },
  secondary: {
    paddingVertical: 10,
  },
  secondaryText: {
    fontFamily: font.body,
    fontSize: 14,
    letterSpacing: track.body,
    color: '#6b7280',
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  secondaryBold: {
    fontFamily: font.emphasis,
    fontSize: 15,
    letterSpacing: track.ui,
    color: PRIMARY,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.92,
  },
});
