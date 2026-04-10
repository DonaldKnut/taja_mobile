export type AuthStackParamList = {
  Onboarding: undefined;
  GetStarted: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  VerifyEmail: { email: string };
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
};

/** Buyer bottom tabs — mirrors web buyer dashboard entry points. */
export type BuyerTabParamList = {
  Home: undefined;
  Marketplace: undefined;
  Orders: undefined;
  Wallet: undefined;
  Account: undefined;
};

/** Seller bottom tabs. */
export type SellerTabParamList = {
  Overview: undefined;
  Marketplace: undefined;
  Orders: undefined;
  Products: undefined;
  Analytics: undefined;
  Account: undefined;
};

/** @deprecated Use BuyerTabParamList */
export type AppTabParamList = BuyerTabParamList;

export type ChatRouteParams = {
  sellerId?: string;
  productId?: string;
  productTitle?: string;
  productImage?: string;
  shopId?: string;
  sellerName?: string;
};

/** Logged-in stack: gate → profile/role/shop/KYC → main tabs. */
export type MainStackParamList = {
  PostAuthGate: undefined;
  OnboardingProfile: { redirect?: string } | undefined;
  RoleSelection: { redirect?: string } | undefined;
  ShopSetup: undefined;
  KycSubmit: undefined;
  ProductCreate: undefined;
  SellerWallet: undefined;
  SellerReferrals: undefined;
  SellerShopProfile: undefined;
  SellerCategories: undefined;
  SellerLogistics: undefined;
  SellerPurchases: undefined;
  SellerAddresses: undefined;
  SellerWishlist: undefined;
  SellerSettings: undefined;
  SellerNotifications: undefined;
  /** Role-based tabs (buyer vs seller) — prefer navigating stack screens (Chat, Marketplace) from outside. */
  MainTabs: undefined;
  Chat: ChatRouteParams | undefined;
  /** Full-screen marketplace (e.g. seller “browse” from overview). */
  Marketplace: undefined;
  ProductDetail: { slug?: string; productId?: string };
  ShopDetail: { shopSlug?: string; shopId?: string; shopName?: string; sellerName?: string };
  Cart: undefined;
  Profile: undefined;
};
