import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = '@taja_onboarding_complete';
const ANDROID_NAV_EXTRA = 28;

export const ONBOARDING_SLIDES: { id: string; image: ImageSourcePropType }[] = [
  { id: '1', image: require('../../../assets/taja_onboard.png') },
  { id: '2', image: require('../../../assets/onboard_two.png') },
];

type Props = NativeStackScreenProps<AuthStackParamList, 'Onboarding'>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export async function markOnboardingComplete() {
  await AsyncStorage.setItem(ONBOARDING_KEY, '1');
}

export async function readOnboardingComplete() {
  return (await AsyncStorage.getItem(ONBOARDING_KEY)) === '1';
}

export function OnboardingScreen({ navigation }: Props) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();
  const footerBottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 24);

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    setIndex(Math.round(x / SCREEN_WIDTH));
  };

  const goNext = () => {
    if (index < ONBOARDING_SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    }
  };

  const onGetStarted = async () => {
    await markOnboardingComplete();
    navigation.replace('GetStarted');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Image
          source={require('../../../assets/taja.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <View style={styles.heroWrap}>
        <FlatList
          ref={listRef}
          data={ONBOARDING_SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumScrollEnd}
          renderItem={({ item }) => (
            <View style={styles.slide}>
              <Image source={item.image} style={styles.hero} resizeMode="contain" />
            </View>
          )}
          getItemLayout={(_, i) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * i,
            index: i,
          })}
        />
        {ONBOARDING_SLIDES.length > 1 && (
          <View style={styles.dots}>
            {ONBOARDING_SLIDES.map((s, i) => (
              <View key={s.id} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: footerBottomPad }]}>
        <Pressable
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={ONBOARDING_SLIDES.length > 1 && index < ONBOARDING_SLIDES.length - 1 ? goNext : onGetStarted}
        >
          <Text style={styles.ctaLabel}>Get Started</Text>
          <View style={styles.ctaIcon}>
            <Text style={styles.ctaChevron}>›</Text>
          </View>
        </Pressable>

        <View style={styles.loginRow}>
          <Text style={styles.loginMuted}>Already have an account? </Text>
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}>Login</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  logo: {
    height: 36,
    width: 180,
    alignSelf: 'flex-start',
  },
  heroWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  slide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  hero: {
    width: SCREEN_WIDTH - 48,
    height: SCREEN_WIDTH * 1.05,
    maxHeight: 420,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#d1d5db',
  },
  dotActive: {
    backgroundColor: '#16a34a',
    width: 22,
  },
  footer: {
    paddingHorizontal: 24,
    gap: 20,
  },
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
  },
  ctaPressed: {
    opacity: 0.92,
  },
  ctaLabel: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    lineHeight: lh(17),
    color: '#ffffff',
    fontSize: 17,
  },
  ctaIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaChevron: {
    fontFamily: font.light,
    color: '#ffffff',
    fontSize: 28,
    marginTop: -2,
    marginLeft: 2,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  loginMuted: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    lineHeight: lh(15),
    fontSize: 15,
    color: '#374151',
  },
  loginLink: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    lineHeight: lh(15),
    fontSize: 15,
    color: '#16a34a',
  },
});
