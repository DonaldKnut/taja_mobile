import React, { useState } from 'react';
import {
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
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
import { register } from '@api/auth';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { AnimatedAuthCtaButton } from '@components/auth/AnimatedAuthCtaButton';
import { GoogleSignInRow } from '@components/auth/GoogleSignInRow';
import { useAuth } from '@store/AuthContext';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';

const BG = require('../../../assets/young-african-woman-local-market-using-her-mobile-phone-credit-card-transaction-168472341.webp');

const PRIMARY = '#15803d';
const MINT = '#d1fae5';
const MINT_HERO = '#ecfdf5';

const ANDROID_NAV_EXTRA = 36;

const ROLE_OPTIONS: { value: 'buyer' | 'seller'; label: string; short: string }[] = [
  {
    value: 'buyer',
    short: 'I want to buy premium products…',
    label: 'I want to buy premium products and shop trusted local sellers',
  },
  {
    value: 'seller',
    short: 'I want to sell on Taja…',
    label: 'I want to sell my products on Taja',
  },
];

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { setAuth } = useAuth();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [roleModal, setRoleModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);

  const mutation = useMutation({
    mutationFn: () =>
      register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role,
      }),
    onSuccess: (result) => {
      if (result.emailSent === false) {
        Alert.alert(
          'Email delivery',
          'We could not send the verification email automatically. You can resend it from the next screen.',
        );
      }
      navigation.replace('VerifyEmail', { email: email.trim() });
    },
    onError: (err: unknown) => {
      setError(
        getUserFacingApiMessage(err, "We couldn't create your account. Please try again in a moment."),
      );
    },
  });

  const selectedRole = ROLE_OPTIONS.find((o) => o.value === role)!;

  const onSubmit = () => {
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    mutation.mutate();
  };

  const canSubmit =
    fullName.trim() &&
    email.trim() &&
    password &&
    confirmPassword &&
    password === confirmPassword;

  const disabled = mutation.isPending || !canSubmit;

  const openPrivacy = () => {
    navigation.navigate('PrivacyPolicy');
  };

  const openTerms = () => {
    navigation.navigate('TermsOfService');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ImageBackground
            source={BG}
            style={styles.hero}
            resizeMode="cover"
          >
            <View style={styles.heroOverlay} />
            <Pressable
              style={[styles.backBtn, { top: Math.max(insets.top, 12) }]}
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('GetStarted'))}
              hitSlop={12}
            >
              <Ionicons name="chevron-back" size={28} color="#ffffff" />
            </Pressable>
            <View style={styles.heroTextWrap}>
              <Text style={styles.heroTitle}>Create a Free Account</Text>
              <Text style={styles.heroSubtitle}>
                Join thousands shopping local markets and premium products on Taja—securely, in one place.
              </Text>
            </View>
          </ImageBackground>

          <View style={[styles.card, { paddingBottom: bottomPad }]}>
            <GoogleSignInRow
              onAuthenticated={setAuth}
              role={role}
              orPosition="below"
              googleTextColor="#111827"
            />

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor={PRIMARY}
              value={fullName}
              onChangeText={setFullName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={PRIMARY}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Pressable
              style={({ pressed }) => [styles.rolePill, pressed && styles.pressed]}
              onPress={() => setRoleModal(true)}
            >
              <View style={styles.roleIconCircle}>
                <Ionicons name="chevron-down" size={18} color="#15803d" />
              </View>
              <Text style={styles.rolePillText} numberOfLines={1}>
                {selectedRole.short}
              </Text>
            </Pressable>

            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Password"
                placeholderTextColor={PRIMARY}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                style={styles.eyeOuter}
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
              >
                <View style={styles.eyeCircle}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={PRIMARY}
                  />
                </View>
              </Pressable>
            </View>

            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm password"
                placeholderTextColor={PRIMARY}
                secureTextEntry={!showConfirm}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <Pressable
                style={styles.eyeOuter}
                onPress={() => setShowConfirm((v) => !v)}
                hitSlop={8}
              >
                <View style={styles.eyeCircle}>
                  <Ionicons
                    name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={PRIMARY}
                  />
                </View>
              </Pressable>
            </View>

            <AnimatedAuthCtaButton
              label="Sign Up"
              loadingLabel="Creating account…"
              pending={mutation.isPending}
              disabled={disabled}
              onPress={onSubmit}
              containerStyle={styles.signUpCtaMargins}
            />

            <Text style={styles.terms}>
              Signing up on Taja means you agree to the{' '}
              <Text style={styles.termsLink} onPress={openPrivacy}>
                Privacy Policy
              </Text>{' '}
              and{' '}
              <Text style={styles.termsLink} onPress={openTerms}>
                Terms of Service
              </Text>
            </Text>

            <View style={styles.loginRow}>
              <Text style={styles.loginMuted}>Already have an account? </Text>
              <Pressable onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>Login</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal transparent visible={roleModal} animationType="fade" onRequestClose={() => setRoleModal(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setRoleModal(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>How will you use Taja?</Text>
            {ROLE_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                style={[styles.modalOption, role === opt.value && styles.modalOptionActive]}
                onPress={() => {
                  setRole(opt.value);
                  setRoleModal(false);
                }}
              >
                <Text
                  style={[
                    styles.modalOptionText,
                    role === opt.value && styles.modalOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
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
  },
  hero: {
    width: '100%',
    minHeight: 280,
    paddingTop: 56,
    paddingBottom: 40,
    justifyContent: 'flex-end',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  backBtn: {
    position: 'absolute',
    left: 12,
    zIndex: 2,
    padding: 4,
  },
  heroTextWrap: {
    paddingHorizontal: 24,
    paddingBottom: 8,
    zIndex: 1,
  },
  heroTitle: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.25),
    letterSpacing: track.display,
    color: MINT_HERO,
    textAlign: 'center',
    marginBottom: 12,
    textShadowColor: 'rgba(0,0,0,0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  heroSubtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#ffffff',
    textAlign: 'center',
    opacity: 0.98,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  card: {
    marginTop: -28,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  errorBanner: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
    marginBottom: 12,
    textAlign: 'center',
  },
  input: {
    fontFamily: font.body,
    letterSpacing: track.ui,
    lineHeight: lh(16),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 12,
    backgroundColor: '#ffffff',
    color: '#111827',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PRIMARY,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  roleIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rolePillText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    lineHeight: lh(15),
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    marginBottom: 12,
    paddingLeft: 18,
    paddingRight: 8,
    minHeight: 52,
  },
  passwordInput: {
    fontFamily: font.body,
    letterSpacing: track.ui,
    lineHeight: lh(16),
    flex: 1,
    paddingVertical: 12,
    color: '#111827',
  },
  eyeOuter: {
    padding: 4,
  },
  eyeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signUpCtaMargins: {
    marginBottom: 20,
  },
  terms: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: track.body,
    color: PRIMARY,
    textAlign: 'center',
    marginBottom: 20,
  },
  termsLink: {
    fontFamily: font.emphasis,
    letterSpacing: track.tight,
    color: '#0f5132',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  loginMuted: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(15),
    color: '#111827',
    fontSize: 15,
  },
  loginLink: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: PRIMARY,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.92,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontFamily: font.emphasis,
    fontSize: 18,
    letterSpacing: track.title,
    lineHeight: lh(18),
    color: '#111827',
    marginBottom: 16,
  },
  modalOption: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#f3f4f6',
  },
  modalOptionActive: {
    backgroundColor: MINT,
  },
  modalOptionText: {
    fontFamily: font.body,
    fontSize: 15,
    letterSpacing: track.body,
    lineHeight: lh(15),
    color: '#374151',
  },
  modalOptionTextActive: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: PRIMARY,
  },
});
