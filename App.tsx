import React, { useEffect } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@store/AuthContext';
import { ToastProvider } from '@store/ToastContext';
import { RootNavigator } from '@navigation/RootNavigator';
import { ramilasFonts } from '@theme/ramilasFonts';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient();

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    ...ramilasFonts,
  });

  useEffect(() => {
    if (fontError) {
      console.warn('[App] Font loading failed; continuing with system fallbacks.', fontError);
    }
  }, [fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider queryClient={queryClient}>
            <RootNavigator />
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

