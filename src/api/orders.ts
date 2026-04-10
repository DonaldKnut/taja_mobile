import { api, buildAuthHeaders } from './client';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'disputed';

type Envelope<T> = {
  success?: boolean;
  message?: string;
  code?: string;
  data?: T;
};

export type OrderItem = {
  _id?: string;
  product?: {
    _id?: string;
    title?: string;
    images?: string[];
  };
  quantity?: number;
  unitPrice?: number;
  subtotal?: number;
};

export type Order = {
  _id: string;
  orderNumber?: string;
  status: OrderStatus;
  paymentStatus?: string;
  createdAt?: string;
  updatedAt?: string;
  totals?: {
    subtotal?: number;
    total?: number;
    shipping?: number;
    tax?: number;
  };
  buyer?: { _id?: string; fullName?: string };
  seller?: { _id?: string; fullName?: string };
  shop?: { _id?: string; shopName?: string };
  items?: OrderItem[];
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    country?: string;
  };
  timeline?: Array<{
    status?: string;
    note?: string;
    timestamp?: string;
    createdAt?: string;
  }>;
  delivery?: {
    trackingNumber?: string;
    carrier?: string;
    trackingUrl?: string;
    estimatedDelivery?: string;
    sellerNotes?: string;
  };
};

export type OrdersResponse = {
  orders: Order[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};

export type TrackingPayload = {
  trackingNumber: string;
  carrier: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
  sellerNotes?: string;
};

export type CreateOrderPayload = {
  items: Array<{ productId: string; quantity: number; variantId?: string }>;
  shippingAddress: string;
  paymentMethod: 'paystack' | 'wallet';
  paymentReference?: string;
  couponCode?: string;
  deliverySlotId?: string;
  fromCart?: boolean;
};

function auth(accessToken?: string) {
  return accessToken?.trim() ? { headers: buildAuthHeaders(accessToken.trim()) } : undefined;
}

function unwrap<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'data' in (raw as object)) {
    return ((raw as Envelope<T>).data ?? (raw as T)) as T;
  }
  return raw as T;
}

function normalizeOrders(raw: unknown): OrdersResponse {
  const data = unwrap<OrdersResponse | { orders?: Order[]; pagination?: OrdersResponse['pagination'] }>(raw);
  const orders = Array.isArray((data as { orders?: Order[] }).orders) ? (data as { orders: Order[] }).orders : [];
  const pagination = (data as { pagination?: OrdersResponse['pagination'] }).pagination;
  return {
    orders,
    pagination: {
      page: pagination?.page ?? 1,
      limit: pagination?.limit ?? 20,
      total: pagination?.total ?? orders.length,
      pages: pagination?.pages ?? 1,
    },
  };
}

export async function getOrders(input: {
  role: 'buyer' | 'seller';
  page?: number;
  limit?: number;
  status?: string;
  accessToken?: string;
}): Promise<OrdersResponse> {
  const res = await api.get('/api/orders', {
    ...(auth(input.accessToken) ?? {}),
    params: {
      role: input.role,
      page: input.page ?? 1,
      limit: input.limit ?? 20,
      status: input.status || undefined,
    },
  });
  return normalizeOrders(res.data);
}

export async function getOrder(orderId: string, accessToken?: string): Promise<Order> {
  const res = await api.get(`/api/orders/${orderId}`, auth(accessToken));
  return unwrap<Order>(res.data);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  accessToken?: string,
): Promise<Order> {
  const res = await api.patch(`/api/orders/${orderId}/status`, { status }, auth(accessToken));
  return unwrap<Order>(res.data);
}

export async function confirmDelivery(
  orderId: string,
  accessToken?: string,
): Promise<{ order?: Order; pointsEarned?: number }> {
  const res = await api.post(`/api/orders/${orderId}/confirm-delivery`, {}, auth(accessToken));
  return unwrap<{ order?: Order; pointsEarned?: number }>(res.data);
}

export async function uploadTracking(orderId: string, payload: TrackingPayload, accessToken?: string): Promise<Order> {
  const res = await api.post(`/api/orders/${orderId}/tracking`, payload, auth(accessToken));
  return unwrap<Order>(res.data);
}

export async function updateTracking(orderId: string, payload: TrackingPayload, accessToken?: string): Promise<Order> {
  const res = await api.put(`/api/orders/${orderId}/tracking`, payload, auth(accessToken));
  return unwrap<Order>(res.data);
}

export async function getTrackingByOrder(orderId: string, accessToken?: string): Promise<{
  status?: string;
  timeline?: Array<{ title?: string; status?: string; timestamp?: string }>;
}> {
  const res = await api.get(`/api/tracking/order/${orderId}`, auth(accessToken));
  return unwrap<{ status?: string; timeline?: Array<{ title?: string; status?: string; timestamp?: string }> }>(
    res.data,
  );
}

export async function createOrder(payload: CreateOrderPayload, accessToken?: string): Promise<Order> {
  const res = await api.post('/api/orders', payload, auth(accessToken));
  return unwrap<Order>(res.data);
}
