import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@store/AuthContext';
import { PostAuthGateScreen } from '@screens/gate/PostAuthGateScreen';
import { OnboardingProfileScreen } from '@screens/onboarding/OnboardingProfileScreen';
import { RoleSelectionScreen } from '@screens/onboarding/RoleSelectionScreen';
import { ShopSetupScreen } from '@screens/seller/ShopSetupScreen';
import { KycSubmitScreen } from '@screens/seller/KycSubmitScreen';
import { ProductCreateScreen } from '@screens/seller/ProductCreateScreen';
import { SellerOverviewScreen } from '@screens/seller/SellerOverviewScreen';
import { SellerProductsScreen } from '@screens/seller/SellerProductsScreen';
import { SellerAnalyticsScreen } from '@screens/seller/SellerAnalyticsScreen';
import { SellerWalletScreen } from '@screens/seller/SellerWalletScreen';
import { SellerReferralsScreen } from '@screens/seller/SellerReferralsScreen';
import { SellerShopProfileScreen } from '@screens/seller/SellerShopProfileScreen';
import { SellerCategoriesScreen } from '@screens/seller/SellerCategoriesScreen';
import { SellerLogisticsScreen } from '@screens/seller/SellerLogisticsScreen';
import { SellerPurchasesScreen } from '@screens/seller/SellerPurchasesScreen';
import { SellerAddressesScreen } from '@screens/seller/SellerAddressesScreen';
import { SellerWishlistScreen } from '@screens/seller/SellerWishlistScreen';
import { SellerSettingsScreen } from '@screens/seller/SellerSettingsScreen';
import { SellerNotificationsScreen } from '@screens/seller/SellerNotificationsScreen';
import { TajaTabBar } from '@components/navigation/TajaTabBar';
import { HomeScreen } from '@screens/home/HomeScreen';
import { OrdersScreen } from '@screens/orders/OrdersScreen';
import { ShopsScreen } from '@screens/shops/ShopsScreen';
import { WalletScreen } from '@screens/wallet/WalletScreen';
import { ChatScreen } from '@screens/chat/ChatScreen';
import { ProfileScreen } from '@screens/profile/ProfileScreen';
import { ProductDetailScreen } from '@screens/product/ProductDetailScreen';
import { ShopDetailScreen } from '@screens/shops/ShopDetailScreen';
import { CartScreen } from '@screens/cart/CartScreen';
import { useChatUnreadTotal } from '@hooks/useChatUnreadTotal';
import type { BuyerTabParamList, MainStackParamList, SellerTabParamList } from '@navigation/types';

const MainStack = createNativeStackNavigator<MainStackParamList>();
const BuyerTabs = createBottomTabNavigator<BuyerTabParamList>();
const SellerTabs = createBottomTabNavigator<SellerTabParamList>();

function BuyerTabsNavigator() {
  const unreadTotal = useChatUnreadTotal();

  return (
    <BuyerTabs.Navigator
      initialRouteName="Home"
      tabBar={(props) => <TajaTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        lazy: true,
      }}
    >
      <BuyerTabs.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color} />
          ),
        }}
      />
      <BuyerTabs.Screen
        name="Marketplace"
        component={ShopsScreen}
        options={{
          tabBarLabel: 'Marketplace',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'storefront' : 'storefront-outline'} size={size} color={color} />
          ),
        }}
      />
      <BuyerTabs.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          tabBarLabel: 'Orders',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size} color={color} />
          ),
        }}
      />
      <BuyerTabs.Screen
        name="Wallet"
        component={WalletScreen}
        options={{
          tabBarLabel: 'Wallet',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'wallet' : 'wallet-outline'} size={size} color={color} />
          ),
        }}
      />
      <BuyerTabs.Screen
        name="Account"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Account',
          tabBarBadge: unreadTotal > 0 ? unreadTotal : undefined,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </BuyerTabs.Navigator>
  );
}

function SellerTabsNavigator() {
  const unreadTotal = useChatUnreadTotal();

  return (
    <SellerTabs.Navigator
      initialRouteName="Overview"
      tabBar={(props) => <TajaTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        lazy: true,
      }}
    >
      <SellerTabs.Screen
        name="Overview"
        component={SellerOverviewScreen}
        options={{
          tabBarLabel: 'Overview',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size} color={color} />
          ),
        }}
      />
      <SellerTabs.Screen
        name="Marketplace"
        component={ShopsScreen}
        options={{
          tabBarLabel: 'Marketplace',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'storefront' : 'storefront-outline'} size={size} color={color} />
          ),
        }}
      />
      <SellerTabs.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          tabBarLabel: 'Orders',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size} color={color} />
          ),
        }}
      />
      <SellerTabs.Screen
        name="Products"
        component={SellerProductsScreen}
        options={{
          tabBarLabel: 'Products',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'cube' : 'cube-outline'} size={size} color={color} />
          ),
        }}
      />
      <SellerTabs.Screen
        name="Analytics"
        component={SellerAnalyticsScreen}
        options={{
          tabBarLabel: 'Analytics',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'bar-chart' : 'bar-chart-outline'} size={size} color={color} />
          ),
        }}
      />
      <SellerTabs.Screen
        name="Account"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Account',
          tabBarBadge: unreadTotal > 0 ? unreadTotal : undefined,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </SellerTabs.Navigator>
  );
}

function RoleBasedMainTabs() {
  const { user } = useAuth();
  if (user?.role === 'seller') {
    return <SellerTabsNavigator />;
  }
  return <BuyerTabsNavigator />;
}

export function MainNavigator() {
  const { user } = useAuth();
  const initialRouteName: keyof MainStackParamList = !user
    ? 'PostAuthGate'
    : needsProfileCompletion(user)
      ? 'OnboardingProfile'
      : user.roleSelected === false
        ? 'RoleSelection'
        : 'PostAuthGate';

  return (
    <MainStack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      <MainStack.Screen name="PostAuthGate" component={PostAuthGateScreen} />
      <MainStack.Screen name="OnboardingProfile" component={OnboardingProfileScreen} />
      <MainStack.Screen name="RoleSelection" component={RoleSelectionScreen} />
      <MainStack.Screen name="ShopSetup" component={ShopSetupScreen} />
      <MainStack.Screen name="KycSubmit" component={KycSubmitScreen} />
      <MainStack.Screen name="ProductCreate" component={ProductCreateScreen} />
      <MainStack.Screen name="SellerWallet" component={SellerWalletScreen} />
      <MainStack.Screen name="SellerReferrals" component={SellerReferralsScreen} />
      <MainStack.Screen name="SellerShopProfile" component={SellerShopProfileScreen} />
      <MainStack.Screen name="SellerCategories" component={SellerCategoriesScreen} />
      <MainStack.Screen name="SellerLogistics" component={SellerLogisticsScreen} />
      <MainStack.Screen name="SellerPurchases" component={SellerPurchasesScreen} />
      <MainStack.Screen name="SellerAddresses" component={SellerAddressesScreen} />
      <MainStack.Screen name="SellerWishlist" component={SellerWishlistScreen} />
      <MainStack.Screen name="SellerSettings" component={SellerSettingsScreen} />
      <MainStack.Screen name="SellerNotifications" component={SellerNotificationsScreen} />
      <MainStack.Screen name="MainTabs" component={RoleBasedMainTabs} />
      <MainStack.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 260,
        }}
      />
      <MainStack.Screen
        name="Marketplace"
        component={ShopsScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 240,
        }}
      />
      <MainStack.Screen
        name="ProductDetail"
        component={ProductDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 260,
        }}
      />
      <MainStack.Screen
        name="ShopDetail"
        component={ShopDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 240,
        }}
      />
      <MainStack.Screen
        name="Cart"
        component={CartScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 240,
        }}
      />
      <MainStack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animationDuration: 220,
        }}
      />
    </MainStack.Navigator>
  );
}

function hasPhone(u: { phone?: string } | null): boolean {
  return Boolean(u?.phone && String(u.phone).trim().length > 0);
}

function hasFullName(u: { fullName?: string } | null): boolean {
  return Boolean(u?.fullName && u.fullName.trim().length >= 2);
}

function needsProfileCompletion(u: { phone?: string; fullName?: string } | null): boolean {
  if (!u) return true;
  return !hasPhone(u) || !hasFullName(u);
}
