import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { font, track } from '@theme/typography';

type ToastTone = 'success' | 'error' | 'info';

type ToastState = {
  visible: boolean;
  tone: ToastTone;
  message: string;
};

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState>({ visible: false, tone: 'info', message: '' });
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-14)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -14, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast((t) => ({ ...t, visible: false })));
  }, [opacity, translateY]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ visible: true, tone, message });
      opacity.setValue(0);
      translateY.setValue(-14);
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 190, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 190, useNativeDriver: true }),
      ]).start();
      timerRef.current = setTimeout(hideToast, 2400);
    },
    [hideToast, opacity, translateY],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);
  const iconName =
    toast.tone === 'success' ? 'checkmark-circle' : toast.tone === 'error' ? 'alert-circle' : 'information-circle';

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast.visible ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.wrap,
            {
              top: Math.max(10, insets.top + 6),
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <View
            style={[
              styles.toast,
              toast.tone === 'success'
                ? styles.success
                : toast.tone === 'error'
                  ? styles.error
                  : styles.info,
            ]}
          >
            <Ionicons name={iconName} size={16} color="#ffffff" />
            <Text style={styles.text} numberOfLines={2}>
              {toast.message}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
  },
  toast: {
    borderRadius: 12,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
  },
  success: { backgroundColor: '#15803d', borderColor: '#14532d' },
  error: { backgroundColor: '#b91c1c', borderColor: '#991b1b' },
  info: { backgroundColor: '#1f2937', borderColor: '#111827' },
  text: {
    flex: 1,
    color: '#ffffff',
    fontFamily: font.body,
    fontSize: 12,
    letterSpacing: track.body,
  },
});
