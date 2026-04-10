import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';

type Props = {
  label: string;
  loadingLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  onPress: () => void;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Primary auth CTA: spring scale on press, chevron nudges forward, idle drift + soft pulse on the arrow circle.
 */
export function AnimatedAuthCtaButton({
  label,
  loadingLabel = label,
  pending = false,
  disabled = false,
  onPress,
  containerStyle,
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const idleChevron = useRef(new Animated.Value(0)).current;
  const pressChevron = useRef(new Animated.Value(0)).current;
  const iconPulse = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);
  const pulseRef = useRef<Animated.CompositeAnimation | null>(null);

  const isInactive = disabled || pending;

  const stopLoops = useCallback(() => {
    loopRef.current?.stop();
    pulseRef.current?.stop();
    loopRef.current = null;
    pulseRef.current = null;
  }, []);

  const startLoops = useCallback(() => {
    stopLoops();
    idleChevron.setValue(0);
    iconPulse.setValue(1);

    loopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(idleChevron, {
          toValue: 3,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(idleChevron, {
          toValue: 0,
          duration: 850,
          useNativeDriver: true,
        }),
      ]),
    );
    loopRef.current.start();

    pulseRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(iconPulse, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(iconPulse, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseRef.current.start();
  }, [stopLoops, idleChevron, iconPulse]);

  useEffect(() => {
    if (isInactive) {
      stopLoops();
      idleChevron.setValue(0);
      iconPulse.setValue(1);
      return;
    }
    startLoops();
    return () => stopLoops();
  }, [isInactive, startLoops, stopLoops, idleChevron, iconPulse]);

  const chevronX = Animated.add(idleChevron, pressChevron);

  const runPressIn = () => {
    stopLoops();
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.97,
        friction: 6,
        tension: 300,
        useNativeDriver: true,
      }),
      Animated.spring(pressChevron, {
        toValue: 6,
        friction: 5,
        tension: 400,
        useNativeDriver: true,
      }),
      Animated.spring(iconPulse, {
        toValue: 0.92,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const runPressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 280,
        useNativeDriver: true,
      }),
      Animated.spring(pressChevron, {
        toValue: 0,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.spring(iconPulse, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!disabled && !pending) {
        startLoops();
      }
    });
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={runPressIn}
      onPressOut={runPressOut}
      disabled={isInactive}
    >
      <Animated.View
        style={[
          styles.cta,
          containerStyle,
          isInactive && styles.ctaDisabled,
          { transform: [{ scale }] },
        ]}
      >
        <Text style={styles.ctaText}>{pending ? loadingLabel : label}</Text>
        <Animated.View style={[styles.ctaIcon, { transform: [{ scale: iconPulse }] }]}>
          <Animated.Text style={[styles.chevron, { transform: [{ translateX: chevronX }] }]}>›</Animated.Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    marginTop: 8,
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
  ctaIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {
    fontFamily: font.light,
    color: '#ffffff',
    fontSize: 28,
    lineHeight: lh(28),
    marginTop: -2,
    marginLeft: 2,
  },
});
