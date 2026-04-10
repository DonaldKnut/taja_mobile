import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@store/AuthContext';
import {
  clearProfilePhotoUri,
  getProfilePhotoUri,
  setProfilePhotoUri,
} from '@lib/profilePhotoStorage';
import { SheetHeader } from '@components/common/SheetHeader';
import { font, lh, track } from '@theme/typography';

const BG = '#F8F9F8';
const FOREST = '#1B3022';
const MINT_SOFT = '#c8e6c9';
const AVATAR = 112;

function displayInitial(user: { fullName?: string; email: string } | null) {
  if (!user) return 'T';
  if (user.fullName?.trim()) return user.fullName.trim().charAt(0).toUpperCase();
  return (user.email.charAt(0) || 'T').toUpperCase();
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const rootNav = useNavigation().getParent<NativeStackNavigationProp<MainStackParamList>>();
  const { user, logout } = useAuth();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [showSignoutModal, setShowSignoutModal] = useState(false);

  const reloadPhoto = useCallback(() => {
    void getProfilePhotoUri().then(setLocalUri);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reloadPhoto();
    }, [reloadPhoto]),
  );

  const serverAvatar = user?.avatar?.trim().startsWith('http') ? user.avatar.trim() : null;
  const showImage = serverAvatar || localUri;

  const pickImage = async () => {
    setPicking(true);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Photos',
          'Allow photo library access to set a profile picture.',
          [{ text: 'OK' }],
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        await setProfilePhotoUri(result.assets[0].uri);
        setLocalUri(result.assets[0].uri);
      }
    } finally {
      setPicking(false);
    }
  };

  const onRemovePhoto = () => {
    Alert.alert('Remove photo', 'Use your initial in the circle instead?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await clearProfilePhotoUri();
          setLocalUri(null);
        },
      },
    ]);
  };

  const bottomPad = 108 + insets.bottom;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: Math.max(insets.top, 16) }]}>
        <Text style={styles.screenTitle}>Profile</Text>
        <Text style={styles.screenSub}>Manage how you appear on Taja.</Text>
      </View>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <Pressable
            onPress={() => void pickImage()}
            disabled={picking}
            style={({ pressed }) => [styles.avatarRing, pressed && styles.avatarPressed]}
            accessibilityLabel="Change profile photo"
          >
            {picking ? (
              <ActivityIndicator size="large" color={FOREST} />
            ) : showImage ? (
              <Image source={{ uri: showImage }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarLetter}>{displayInitial(user)}</Text>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={18} color="#ffffff" />
            </View>
          </Pressable>
          <Pressable onPress={() => void pickImage()} disabled={picking} hitSlop={8}>
            <Text style={styles.changePhoto}>Change photo</Text>
          </Pressable>
          {localUri && !serverAvatar ? (
            <Pressable onPress={onRemovePhoto} hitSlop={8}>
              <Text style={styles.removePhoto}>Remove local photo</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Full name</Text>
          <Text style={styles.value}>{user?.fullName?.trim() || '—'}</Text>
          <View style={styles.divider} />
          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{user?.email ?? '—'}</Text>
          {user?.phone ? (
            <>
              <View style={styles.divider} />
              <Text style={styles.label}>Phone</Text>
              <Text style={styles.value}>{user.phone}</Text>
            </>
          ) : null}
          <View style={styles.divider} />
          <Text style={styles.label}>Role</Text>
          <Text style={styles.value}>{user?.role ?? '—'}</Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
          onPress={() => rootNav?.navigate('Chat')}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={22} color={FOREST} />
          <View style={styles.linkCardText}>
            <Text style={styles.linkTitle}>Messages</Text>
            <Text style={styles.linkSub}>Inbox and seller chats</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
        </Pressable>

        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('Marketplace')}
          >
            <Ionicons name="storefront-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Browse marketplace</Text>
              <Text style={styles.linkSub}>Shop as a buyer would</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('Cart')}
          >
            <Ionicons name="cart-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Cart & checkout</Text>
              <Text style={styles.linkSub}>Complete purchases from marketplace</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}

        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerShopProfile')}
          >
            <Ionicons name="storefront-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Shop Profile</Text>
              <Text style={styles.linkSub}>Edit social links, logo, and banner</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}

        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerWallet')}
          >
            <Ionicons name="wallet-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Wallet</Text>
              <Text style={styles.linkSub}>Balance, transactions, and funding</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}

        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerReferrals')}
          >
            <Ionicons name="gift-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Referrals</Text>
              <Text style={styles.linkSub}>Code, link, and referred users</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerPurchases')}
          >
            <Ionicons name="bag-check-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Purchases</Text>
              <Text style={styles.linkSub}>Your buyer-side orders</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerAddresses')}
          >
            <Ionicons name="location-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Addresses</Text>
              <Text style={styles.linkSub}>Manage delivery addresses</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerWishlist')}
          >
            <Ionicons name="heart-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Wishlist</Text>
              <Text style={styles.linkSub}>Saved products</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
        {user?.role === 'seller' ? (
          <Pressable
            style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
            onPress={() => rootNav?.navigate('SellerSettings')}
          >
            <Ionicons name="settings-outline" size={22} color={FOREST} />
            <View style={styles.linkCardText}>
              <Text style={styles.linkTitle}>Settings</Text>
              <Text style={styles.linkSub}>Profile and account preferences</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
          onPress={() => setShowSignoutModal(true)}
        >
          <Ionicons name="log-out-outline" size={22} color="#b91c1c" />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={showSignoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSignoutModal(false)}
      >
        <Pressable style={styles.signoutBackdrop} onPress={() => setShowSignoutModal(false)}>
          <Pressable style={styles.signoutCard} onPress={() => null}>
            <SheetHeader title="Sign out" onClose={() => setShowSignoutModal(false)} />
            <Text style={styles.signoutLead}>Leave Taja on this device?</Text>
            <Text style={styles.signoutSub}>
              You can sign in again anytime to continue shopping and managing your account.
            </Text>
            <View style={styles.signoutActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setShowSignoutModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.confirmBtn}
                onPress={() => {
                  setShowSignoutModal(false);
                  void logout();
                }}
              >
                <Text style={styles.confirmText}>Sign out</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  fixedHeader: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    backgroundColor: BG,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  scroll: { paddingHorizontal: 20, paddingTop: 12 },
  screenTitle: {
    fontFamily: font.display,
    fontSize: 28,
    lineHeight: lh(28, 1.2),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 6,
  },
  screenSub: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 28,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarRing: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: '#ffffff',
    borderWidth: 3,
    borderColor: MINT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 12,
  },
  avatarPressed: { opacity: 0.92 },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarLetter: {
    fontFamily: font.display,
    fontSize: 44,
    lineHeight: AVATAR,
    letterSpacing: track.display,
    color: FOREST,
    textAlign: 'center',
    width: AVATAR,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FOREST,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  changePhoto: {
    fontFamily: font.emphasis,
    fontSize: 15,
    letterSpacing: track.ui,
    color: FOREST,
  },
  removePhoto: {
    fontFamily: font.body,
    fontSize: 13,
    letterSpacing: track.body,
    color: '#6b7280',
    marginTop: 8,
    textDecorationLine: 'underline',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  label: {
    fontFamily: font.emphasis,
    fontSize: 12,
    letterSpacing: track.label,
    color: '#6b7280',
    marginBottom: 4,
  },
  value: {
    fontFamily: font.body,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e5e7eb',
    marginVertical: 14,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  linkCardText: { flex: 1 },
  linkTitle: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#111827',
  },
  linkSub: {
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  signOutText: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.ui,
    color: '#b91c1c',
  },
  signoutBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  signoutCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 14,
  },
  signoutLead: {
    fontFamily: font.emphasis,
    fontSize: 17,
    color: '#111827',
    marginTop: 2,
  },
  signoutSub: {
    marginTop: 8,
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13, 1.35),
    color: '#4b5563',
  },
  signoutActions: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#374151',
  },
  confirmBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#b91c1c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#ffffff',
  },
  pressed: { opacity: 0.92 },
});
