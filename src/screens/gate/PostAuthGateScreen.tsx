import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { useAuth } from '@store/AuthContext';
import { authLog, authLogUser } from '@lib/authDebug';

type Props = NativeStackScreenProps<MainStackParamList, 'PostAuthGate'>;

function hasPhone(u: { phone?: string } | null): boolean {
  return Boolean(u?.phone && String(u.phone).trim().length > 0);
}

function hasFullName(u: { fullName?: string } | null): boolean {
  return Boolean(u?.fullName && u.fullName.trim().length >= 2);
}

/** Profile step: phone + name (web parity after email verify). */
function needsProfileCompletion(u: { phone?: string; fullName?: string } | null): boolean {
  if (!u) return true;
  return !hasPhone(u) || !hasFullName(u);
}

export function PostAuthGateScreen({ navigation }: Props) {
  const { user, refreshUser, logout } = useAuth();
  const refreshRef = useRef(refreshUser);
  const logoutRef = useRef(logout);
  refreshRef.current = refreshUser;
  logoutRef.current = logout;

  /** Don’t wait on `/me` — send incomplete profiles straight to the form after mount. */
  useEffect(() => {
    if (!user) {
      authLog('PostAuthGate: layout — user is null (unexpected inside MainNavigator)');
      return;
    }
    if (needsProfileCompletion(user)) {
      authLog('PostAuthGate: route → OnboardingProfile (needs phone or full name)');
      authLogUser('PostAuthGate: user snapshot', user);
      navigation.replace('OnboardingProfile', {});
    }
  }, [user, navigation]);

  useEffect(() => {
    if (!user) return;
    if (needsProfileCompletion(user)) {
      authLog('PostAuthGate: effect — profile incomplete; background refresh only');
      refreshRef.current().catch(() => {});
      return;
    }

    let alive = true;
    (async () => {
      authLog('PostAuthGate: effect — profile complete; refresh then route');
      const u = await refreshRef.current();
      if (!alive) return;
      if (!u) {
        authLog('PostAuthGate: refresh returned null → logout');
        await logoutRef.current();
        return;
      }
      if (needsProfileCompletion(u)) {
        authLog('PostAuthGate: after refresh still needs profile → OnboardingProfile');
        navigation.replace('OnboardingProfile', {});
        return;
      }
      if (u.roleSelected === false) {
        authLog('PostAuthGate: → RoleSelection (roleSelected === false)');
        navigation.replace('RoleSelection', {});
        return;
      }
      authLog('PostAuthGate: → MainTabs');
      navigation.replace('MainTabs');
    })();
    return () => {
      alive = false;
    };
  }, [user, navigation]);

  if (!user) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#15803d" />
      </View>
    );
  }

  if (needsProfileCompletion(user)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#15803d" />
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#15803d" />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
});
