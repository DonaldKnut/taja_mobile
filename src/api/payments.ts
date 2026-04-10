import { api, buildAuthHeaders } from './client';

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken.trim()) };
  }
  return undefined;
}

export async function createPayout(
  payload: { orderId?: string; amount?: number; note?: string },
  accessToken?: string,
): Promise<void> {
  await api.post('/api/payments/payout', payload, authConfig(accessToken));
}

export type PaymentsConfig = {
  paystackPublicKey?: string;
  publicKey?: string;
  paymentUrl?: string;
  checkoutUrl?: string;
  [k: string]: unknown;
};

export async function getPaymentsConfig(accessToken?: string): Promise<PaymentsConfig> {
  const res = await api.get('/api/payments/config', authConfig(accessToken));
  const body = res.data as { data?: PaymentsConfig } | PaymentsConfig;
  return (body && typeof body === 'object' && 'data' in body ? body.data : body) ?? {};
}

export type CheckoutInitPayload = {
  items: Array<{ productId: string; quantity: number; variantId?: string }>;
  shippingAddress: string;
  couponCode?: string;
  deliverySlotId?: string;
  fromCart?: boolean;
  channel?: 'mobile';
  returnUrl?: string;
};

export type CheckoutInitResponse = {
  provider?: string;
  checkoutUrl?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  expiresAt?: string;
  returnUrl?: string;
};

export async function initCheckoutPayment(
  payload: CheckoutInitPayload,
  accessToken?: string,
): Promise<CheckoutInitResponse> {
  const res = await api.post('/api/payments/checkout/init', payload, authConfig(accessToken));
  const body = res.data as { data?: CheckoutInitResponse } | CheckoutInitResponse;
  return (body && typeof body === 'object' && 'data' in body ? body.data : body) ?? {};
}

export async function verifyPayment(
  payload: { reference: string; provider?: 'paystack' | 'flutterwave' },
  accessToken?: string,
): Promise<{ verified?: boolean; status?: string; reference?: string }> {
  const res = await api.post('/api/payments/verify', payload, authConfig(accessToken));
  const body = res.data as { data?: { verified?: boolean; status?: string; reference?: string } } | {
    verified?: boolean;
    status?: string;
    reference?: string;
  };
  return (body && typeof body === 'object' && 'data' in body ? body.data : body) ?? {};
}
