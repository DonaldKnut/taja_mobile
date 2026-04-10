import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const FOREST = '#1B3022';
/** Outer floating bar — inner active chips use a slightly smaller radius so they visually match. */
const OUTER_RADIUS = 28;
const PILL_HORIZONTAL_PADDING = 8;
const ACTIVE_INSET = 4;

export function TajaTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [pillWidth, setPillWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const tabCount = Math.max(state.routes.length, 1);
  const slotWidth = useMemo(() => {
    if (pillWidth <= 0) return 0;
    return (pillWidth - PILL_HORIZONTAL_PADDING * 2) / tabCount;
  }, [pillWidth, tabCount]);

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    if (slotWidth <= 0) return;
    Animated.timing(translateX, {
      toValue: PILL_HORIZONTAL_PADDING + slotWidth * state.index + ACTIVE_INSET,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [state.index, slotWidth, translateX]);

  const bottomOffset =
    Platform.OS === 'android'
      ? Math.max(insets.bottom, 12) + 16
      : Math.max(insets.bottom, 10) + 12;

  return (
    <View style={[styles.shell, { bottom: bottomOffset, left: 12, right: 12 }]}>
      <View style={styles.pill} onLayout={(e) => setPillWidth(e.nativeEvent.layout.width)}>
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                width: Math.max(slotWidth - ACTIVE_INSET * 2, 0),
                transform: [{ translateX }],
              },
            ]}
          />
        ) : null}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const color = focused ? '#ffffff' : FOREST;
          const icon = options.tabBarIcon?.({ focused, color, size: 20 });
          const rawBadge = options.tabBarBadge;
          const badgeCount =
            typeof rawBadge === 'number' && Number.isFinite(rawBadge) ? Math.max(0, Math.floor(rawBadge)) : 0;

          const onPress = () => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={styles.tabSlot}
            >
              <View style={styles.tabChip}>
                {icon}
                {badgeCount > 0 ? (
                  <View style={styles.badge}>
                    <View style={styles.badgeInner}>
                      {/* keep tab bar minimal: dot for 1-9, number for 10+ */}
                      {badgeCount > 9 ? (
                        <Animated.Text style={styles.badgeText}>{badgeCount > 99 ? '99+' : String(badgeCount)}</Animated.Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    zIndex: 100,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: OUTER_RADIUS,
    paddingVertical: 10,
    paddingHorizontal: PILL_HORIZONTAL_PADDING,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.82)',
  },
  tabSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  tabChip: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  activeIndicator: {
    position: 'absolute',
    top: ACTIVE_INSET,
    bottom: ACTIVE_INSET,
    backgroundColor: 'rgba(27,48,34,0.9)',
    borderRadius: 24,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  badgeInner: {
    minWidth: 10,
    height: 10,
    borderRadius: 10,
    backgroundColor: '#dc2626',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 8,
    color: '#ffffff',
    fontWeight: '700',
  },
});
