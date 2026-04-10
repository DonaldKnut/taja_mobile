import React, { useState } from 'react';
import {
  Image,
  ImageBackground,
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
import { login } from '@api/auth';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { AnimatedAuthCtaButton } from '@components/auth/AnimatedAuthCtaButton';
import { GoogleSignInRow } from '@components/auth/GoogleSignInRow';
import { useAuth } from '@store/AuthContext';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';
import { authLog, authLogAxiosError, authLogUser } from '@lib/authDebug';

const BG = require('../../../assets/black_african_man_202603180536.png');

const PRIMARY = '#15803d';
const MINT_HERO = '#ecfdf5';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { setAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);

  const mutation = useMutation({
    mutationFn: () => login(email.trim(), password),
    onMutate: () => {
      authLog('login: request', { email: email.trim() });
    },
    onSuccess: async (data) => {
      authLogUser('login: API returned user', data.user);
      try {
        await setAuth(data);
        authLog('login: setAuth + SecureStore finished');
      } catch (e) {
        authLogAxiosError('login: setAuth / SecureStore failed', e);
        throw e;
      }
    },
    onError: (err: unknown) => {
      authLogAxiosError('login: API error', err);
      setError(
        getUserFacingApiMessage(err, "Couldn't sign you in. Please try again."),
      );
    },
  });

  const disabled = mutation.isPending || !email || !password;

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('GetStarted');
    }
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
              onPress={goBack}
              hitSlop={12}
            >
              <Ionicons name="chevron-back" size={28} color="#ffffff" />
            </Pressable>
            <View style={styles.heroTextWrap}>
              <Image
                source={require('../../../assets/taja_white.png')}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={styles.heroTitle}>Welcome Back</Text>
              <Text style={styles.heroSubtitle}>
                Sign in to browse markets, track orders, and pick up where you left off.
              </Text>
            </View>
          </ImageBackground>

          <View style={[styles.card, { paddingBottom: Math.max(bottomPad, 32) }]}>
            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="chinedu@gmail.com"
                placeholderTextColor="rgba(21, 128, 61, 0.45)"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="rgba(21, 128, 61, 0.45)"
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
            </View>

            <Pressable
              style={styles.forgotRow}
              onPress={() => navigation.navigate('ForgotPassword')}
              hitSlop={8}
            >
              <Text style={styles.forgotLink}>Forgot password?</Text>
            </Pressable>

            <AnimatedAuthCtaButton
              label="Sign in"
              loadingLabel="Signing in…"
              pending={mutation.isPending}
              disabled={disabled}
              onPress={() => mutation.mutate()}
              containerStyle={styles.signInCtaMargins}
            />

            <GoogleSignInRow 
              onAuthenticated={setAuth} 
              orPosition="below" 
              googleTextColor="#111827"
            />

            <View style={styles.signupRow}>
              <Text style={styles.signupMuted}>Don&apos;t have an account? </Text>
              <Pressable onPress={() => navigation.navigate('Register')}>
                <Text style={styles.signupLink}>Sign up</Text>
              </Pressable>
            </View>

            <Text style={styles.footerTagline}>
              Trusted local shopping, orders you can follow, and secure checkout on Taja.
            </Text>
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
  },
  hero: {
    width: '100%',
    minHeight: 300,
    paddingTop: 64,
    paddingBottom: 48,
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
    alignItems: 'center',
  },
  logo: {
    height: 40,
    width: 220,
    marginBottom: 20,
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
    flex: 1,
    marginTop: -28,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 32,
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
    textAlign: 'center',
    marginBottom: 16,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    fontFamily: font.body,
    fontSize: 16,
    letterSpacing: track.ui,
    lineHeight: lh(16),
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    color: '#111827',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: PRIMARY,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    paddingLeft: 18,
    paddingRight: 8,
    minHeight: 52,
  },
  passwordInput: {
    fontFamily: font.body,
    fontSize: 16,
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
  forgotRow: {
    alignSelf: 'flex-end',
    marginBottom: 24,
    marginTop: -4,
  },
  forgotLink: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: PRIMARY,
  },
  signInCtaMargins: {
    marginBottom: 20,
  },
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 24,
  },
  signupMuted: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(15),
    color: '#374151',
    fontSize: 15,
  },
  signupLink: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: PRIMARY,
    fontSize: 15,
  },
  footerTagline: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: track.body,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 32,
    marginBottom: 12,
  },
});
