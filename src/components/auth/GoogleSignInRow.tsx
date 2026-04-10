import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTajaGoogleSignIn } from '@hooks/useTajaGoogleSignIn';
import type { AuthResponse } from '@api/auth';
import { GOOGLE_WEB_CLIENT_ID } from '@config/env';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';
const MINT = '#d1fae5';

type OrPosition = 'above' | 'below' | 'none';

type InnerProps = {
  onAuthenticated: (session: AuthResponse) => Promise<void>;
  role?: 'buyer' | 'seller';
  /** Use `none` when the Google button stands alone (e.g. Get Started). */
  orPosition: OrPosition;
  googleTextColor?: string;
};

function OrRow() {
  return (
    <View style={styles.orRow}>
      <View style={styles.orLine} />
      <Text style={styles.orText}>OR</Text>
      <View style={styles.orLine} />
    </View>
  );
}

function GoogleSignInRowInner({
  onAuthenticated,
  role = 'buyer',
  orPosition,
  googleTextColor = PRIMARY,
}: InnerProps) {
  const { promptGoogleSignIn, googleBusy, googleError } = useTajaGoogleSignIn(onAuthenticated, role);

  return (
    <View>
      {orPosition === 'above' ? <OrRow /> : null}

      {googleError ? <Text style={styles.errorBanner}>{googleError}</Text> : null}

      <Pressable
        style={({ pressed }) => [styles.btnGoogle, pressed && styles.pressed, googleBusy && styles.disabled]}
        onPress={() => promptGoogleSignIn()}
        disabled={googleBusy}
      >
        <Image
          source={require('../../../assets/google.png')}
          style={styles.googleIcon}
          resizeMode="contain"
        />
        <Text style={[styles.btnGoogleText, { color: googleTextColor }]}>
          {googleBusy ? 'Signing in…' : 'Continue with Google'}
        </Text>
      </Pressable>

      {orPosition === 'below' ? <OrRow /> : null}
    </View>
  );
}

/**
 * Google button + optional OR divider. Renders nothing if `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is unset.
 */
export function GoogleSignInRow(props: InnerProps) {
  if (!GOOGLE_WEB_CLIENT_ID.trim()) {
    return null;
  }
  return <GoogleSignInRowInner {...props} />;
}

const styles = StyleSheet.create({
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 20,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: PRIMARY,
  },
  orText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.ui,
    color: PRIMARY,
  },
  errorBanner: {
    fontFamily: font.body,
    letterSpacing: track.body,
    lineHeight: lh(14),
    color: '#b91c1c',
    textAlign: 'center',
    marginBottom: 12,
  },
  btnGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: MINT,
    borderRadius: 999,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  googleIcon: {
    width: 24,
    height: 24,
  },
  btnGoogleText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.92,
  },
  disabled: {
    opacity: 0.65,
  },
});
