import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  ImageSourcePropType,
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { GoogleSignInRow } from '@components/auth/GoogleSignInRow';
import { useAuth } from '@store/AuthContext';
import { font, lh, track } from '@theme/typography';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SLIDER_HEIGHT = Math.round(SCREEN_HEIGHT * 0.58);

const HERO_SLIDES: { id: string; source: ImageSourcePropType }[] = [
  { id: 'browm', source: require('../../../assets/browm.png') },
  { id: 'market', source: require('../../../assets/01JNKHRW58BXPZ66G7ZA6P1T94.png') },
  { id: 'download', source: require('../../../assets/download.png') },
];

const AUTO_ADVANCE_MS = 4500;

/** Extra space above Android system nav (3-button / gesture bar) so CTAs sit clearly higher */
const ANDROID_NAV_EXTRA = 56;

type Props = NativeStackScreenProps<AuthStackParamList, 'GetStarted'>;

export function GetStartedScreen({ navigation }: Props) {
  const { setAuth } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPad =
    insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);
  const listRef = useRef<FlatList>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  const onMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    setSlideIndex(Math.round(x / SCREEN_WIDTH));
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setSlideIndex((prev) => {
        const next = (prev + 1) % HERO_SLIDES.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(id);
  }, []);

  const renderItem: ListRenderItem<(typeof HERO_SLIDES)[number]> = useCallback(
    ({ item }) => (
      <View style={styles.slide}>
        <Image source={item.source} style={styles.slideImage} resizeMode="cover" />
        <View style={styles.slideOverlay} />
      </View>
    ),
    [],
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.heroSection, { height: SLIDER_HEIGHT }]}>
        <FlatList
          ref={listRef}
          data={HERO_SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumScrollEnd}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          decelerationRate="fast"
        />
        <View style={styles.dots} pointerEvents="none">
          {HERO_SLIDES.map((s, i) => (
            <View key={s.id} style={[styles.dot, i === slideIndex && styles.dotActive]} />
          ))}
        </View>
      </View>

      <View
        style={[
          styles.card,
          {
            paddingBottom: bottomPad,
          },
        ]}
      >
        <Image
          source={require('../../../assets/taja_icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.cardTitle}>Get Started</Text>
        <Text style={styles.body}>
          Discover trusted sellers, browse local markets, and shop with confidence.
        </Text>

        <Pressable
          style={({ pressed }) => [styles.btnEmail, pressed && styles.btnPressed]}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.btnEmailText}>Continue with Email</Text>
        </Pressable>

        <GoogleSignInRow
          onAuthenticated={setAuth}
          orPosition="none"
          googleTextColor={FOREST}
        />
      </View>
    </View>
  );
}

const FOREST = '#14532d';
const MINT = '#d1fae5';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  heroSection: {
    width: '100%',
    position: 'relative',
  },
  slide: {
    width: SCREEN_WIDTH,
    height: '100%',
  },
  slideImage: {
    ...StyleSheet.absoluteFillObject,
    width: SCREEN_WIDTH,
    height: '100%',
  },
  slideOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  dots: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  dotActive: {
    backgroundColor: '#ffffff',
    width: 22,
  },
  card: {
    flex: 1,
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
  logo: {
    height: 56,
    width: 56,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  cardTitle: {
    fontFamily: font.display,
    fontSize: 26,
    lineHeight: lh(26, 1.25),
    letterSpacing: track.display,
    color: FOREST,
    marginBottom: 12,
  },
  body: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#111827',
    marginBottom: 20,
  },
  btnEmail: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  btnPressed: {
    opacity: 0.92,
  },
  btnEmailText: {
    fontFamily: font.emphasis,
    letterSpacing: track.ui,
    color: '#ffffff',
    fontSize: 16,
  },
});
