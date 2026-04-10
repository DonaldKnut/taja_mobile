import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import { useAuth } from '@store/AuthContext';
import { GetStartedScreen } from '@screens/auth/GetStartedScreen';
import { LoginScreen } from '@screens/auth/LoginScreen';
import { RegisterScreen } from '@screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '@screens/auth/ForgotPasswordScreen';
import { VerifyEmailScreen } from '@screens/auth/VerifyEmailScreen';
import { PrivacyPolicyScreen } from '@screens/legal/PrivacyPolicyScreen';
import { TermsOfServiceScreen } from '@screens/legal/TermsOfServiceScreen';
import { OnboardingScreen, readOnboardingComplete } from '@screens/onboarding/OnboardingScreen';
import { MainNavigator } from '@navigation/MainNavigator';
import type { AuthStackParamList } from '@navigation/types';
import { font, track } from '@theme/typography';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();

export function RootNavigator() {
  const { user, isLoading } = useAuth();
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const done = await readOnboardingComplete();
        if (!cancelled) {
          setOnboardingDone(done);
        }
      } finally {
        if (!cancelled) {
          setOnboardingReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const appReady = !isLoading && onboardingReady;

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  if (!appReady) {
    return null;
  }

  return (
    <NavigationContainer>
      {user ? (
        <MainNavigator />
      ) : (
        <AuthStack.Navigator
          initialRouteName={onboardingDone ? 'Login' : 'Onboarding'}
          screenOptions={{
            animation: 'fade',
            headerTitleStyle: { fontFamily: font.emphasis, letterSpacing: track.title },
            headerBackTitleStyle: { fontFamily: font.body, letterSpacing: track.ui },
          }}
        >
          <AuthStack.Screen
            name="Onboarding"
            component={OnboardingScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="GetStarted"
            component={GetStartedScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="ForgotPassword"
            component={ForgotPasswordScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="VerifyEmail"
            component={VerifyEmailScreen}
            options={{ headerShown: false }}
          />
          <AuthStack.Screen
            name="PrivacyPolicy"
            component={PrivacyPolicyScreen}
            options={{ title: 'Privacy Policy', headerShown: true }}
          />
          <AuthStack.Screen
            name="TermsOfService"
            component={TermsOfServiceScreen}
            options={{ title: 'Terms of Service', headerShown: true }}
          />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}
