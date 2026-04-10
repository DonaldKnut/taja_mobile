import { api, buildAuthHeaders } from './client';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export type ApiCartProduct = {
  _id?: string;
  id?: string;
  title?: string;
  name?: string;
  images?: string[];
  image?: string;
  price?: number;
  unitPrice?: number;
  stock?: number;
  moq?: number;
  seller?: string | { _id?: string; fullName?: string; name?: string; avatar?: string };
  shop?: { shopName?: string; name?: string; logo?: string };
};

export type ApiCartItem = {
  _id?: string;
  id?: string;
  itemId?: string;
  product?: string | ApiCartProduct;
  productId?: string;
  title?: string;
  name?: string;
  images?: string[];
  image?: string;
  price?: number;
  unitPrice?: number;
  quantity?: number;
  subtotal?: number;
  stock?: number;
  moq?: number;
  variantId?: string;
  variantName?: string;
  seller?: string | { _id?: string; fullName?: string; name?: string; avatar?: string };
  shop?: { shopName?: string; name?: string; logo?: string };
};

export type CartLine = {
  itemId: string;
  productId?: string;
  title: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  stock: number;
  moq: number;
  images: string[];
  variantId?: string;
  variantName?: string;
  sellerId?: string;
  sellerName?: string;
  sellerImage?: string;
};

export type CartState = {
  items: CartLine[];
  totals: {
    subtotal: number;
    total: number;
  };
};

const ACCESS_KEY = 'taja_access_token';

async function resolveAccessToken(accessToken?: string): Promise<string | undefined> {
  if (typeof accessToken === 'string' && accessToken.trim().length > 0) {
    return accessToken.trim();
  }

  const fromDefaults = api.defaults.headers.common.Authorization;
  if (typeof fromDefaults === 'string') {
    const raw = fromDefaults.trim();
    if (raw.toLowerCase().startsWith('bearer ')) return raw.slice(7).trim();
    if (raw.length > 0) return raw;
  }

  const stored = await SecureStore.getItemAsync(ACCESS_KEY);
  if (typeof stored === 'string' && stored.trim().length > 0) {
    return stored.trim();
  }

  return undefined;
}

async function withAuth(accessToken?: string) {
  const token = await resolveAccessToken(accessToken);
  if (token) return { headers: buildAuthHeaders(token) };
  return undefined;
}

type Envelope = Record<string, unknown>;

function toNumber(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const parsed = Number(v.replace(/,/g, '').trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeCart(raw: unknown): CartState {
  const root = (raw && typeof raw === 'object' ? raw : {}) as Envelope;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Envelope;
  const totalsObj = (data.totals && typeof data.totals === 'object' ? data.totals : {}) as Envelope;
  const rawItems =
    (Array.isArray(data.items) && data.items) ||
    (Array.isArray(data.cartItems) && data.cartItems) ||
    [];

  const items: CartLine[] = (rawItems as unknown[])
    .map((r, idx) => {
      const o = (r && typeof r === 'object' ? r : {}) as ApiCartItem;
      const productObj =
        o.product && typeof o.product === 'object' ? (o.product as ApiCartProduct) : undefined;
      const productId =
        typeof o.product === 'string'
          ? o.product
          : productObj?._id || productObj?.id || (typeof o.productId === 'string' ? o.productId : undefined);
      const itemId = o._id || o.id || o.itemId || `${productId || 'item'}-${idx}`;
      const title = o.title || o.name || productObj?.title || productObj?.name || 'Cart item';
      const unitPrice = toNumber(
        o.unitPrice,
        toNumber(o.price, toNumber(productObj?.unitPrice, toNumber(productObj?.price, 0))),
      );
      const quantity = Math.max(1, toNumber(o.quantity, 1));
      const subtotal = toNumber(o.subtotal, unitPrice * quantity);
      const imagesRaw =
        (Array.isArray(o.images) && o.images) ||
        (Array.isArray(productObj?.images) && productObj?.images) ||
        [];
      const images = [
        ...(typeof o.image === 'string' ? [o.image] : []),
        ...(typeof productObj?.image === 'string' ? [productObj.image] : []),
        ...imagesRaw.filter((x): x is string => typeof x === 'string'),
      ];
      const stock = toNumber(o.stock, toNumber(productObj?.stock, 999));
      const moq = Math.max(1, toNumber(o.moq, toNumber(productObj?.moq, 1)));
      const sellerRaw = o.seller ?? productObj?.seller;
      const shopRaw = o.shop ?? productObj?.shop;
      const sellerId =
        typeof sellerRaw === 'string'
          ? sellerRaw
          : sellerRaw && typeof sellerRaw === 'object' && typeof sellerRaw._id === 'string'
            ? sellerRaw._id
            : undefined;
      const sellerNameFromSeller =
        sellerRaw && typeof sellerRaw === 'object'
          ? sellerRaw.fullName || sellerRaw.name
          : undefined;
      const sellerNameFromShop =
        shopRaw && typeof shopRaw === 'object' ? shopRaw.shopName || shopRaw.name : undefined;
      const sellerName = sellerNameFromShop || sellerNameFromSeller;
      const sellerImage =
        (sellerRaw && typeof sellerRaw === 'object' && typeof sellerRaw.avatar === 'string' && sellerRaw.avatar) ||
        (shopRaw && typeof shopRaw === 'object' && typeof shopRaw.logo === 'string' && shopRaw.logo) ||
        undefined;
      return {
        itemId,
        productId,
        title,
        unitPrice,
        quantity,
        subtotal,
        stock,
        moq,
        images,
        variantId: o.variantId,
        variantName: o.variantName,
        sellerId,
        sellerName,
        sellerImage,
      };
    })
    .filter((i) => i.itemId.length > 0);

  const subtotal = toNumber(
    totalsObj.subtotal,
    items.reduce((acc, item) => acc + item.subtotal, 0),
  );
  const total = toNumber(totalsObj.total, subtotal);

  return { items, totals: { subtotal, total } };
}

export async function getCart(accessToken?: string): Promise<CartState> {
  const res = await api.get('/api/cart', await withAuth(accessToken));
  return normalizeCart(res.data);
}

export async function addToCart(input: {
  productId: string;
  quantity?: number;
  variantId?: string;
  variantName?: string;
  accessToken?: string;
}): Promise<CartState> {
  const quantity = Math.max(1, input.quantity ?? 1);
  const authConfig = await withAuth(input.accessToken);
  const attempts = [
    {
      url: '/api/cart',
      body: {
        productId: input.productId,
        quantity,
        variantId: input.variantId,
        variantName: input.variantName,
      },
    },
    {
      url: '/api/cart/add',
      body: {
        productId: input.productId,
        quantity,
        variantId: input.variantId,
        variantName: input.variantName,
      },
    },
    {
      url: '/api/cart',
      body: {
        product: input.productId,
        qty: quantity,
        variantId: input.variantId,
        variantName: input.variantName,
      },
    },
    {
      url: '/api/cart/add',
      body: {
        product: input.productId,
        qty: quantity,
        variantId: input.variantId,
        variantName: input.variantName,
      },
    },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      const res = await api.post(attempt.url, attempt.body, authConfig);
      return normalizeCart(res.data);
    } catch (err) {
      lastErr = err;
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        // Keep trying only for "shape/route mismatch" cases.
        if (status != null && status !== 400 && status !== 404 && status !== 422) {
          break;
        }
      } else {
        break;
      }
    }
  }

  if (axios.isAxiosError(lastErr)) {
    const raw = lastErr.response?.data;
    const msg =
      raw && typeof raw === 'object' && 'message' in raw && typeof (raw as { message?: unknown }).message === 'string'
        ? (raw as { message: string }).message
        : lastErr.message || 'Could not add item to cart.';
    throw new Error(msg);
  }

  throw new Error('Could not add item to cart.');
}

export async function updateCartItemQuantity(
  itemId: string,
  quantity: number,
  accessToken?: string,
  productId?: string,
): Promise<CartState> {
  const authConfig = await withAuth(accessToken);
  const attempts = [
    { url: `/api/cart/${encodeURIComponent(itemId)}`, body: { quantity } },
    { url: `/api/cart/${encodeURIComponent(itemId)}`, body: { qty: quantity } },
    ...(productId
      ? [
          { url: `/api/cart/product/${encodeURIComponent(productId)}`, body: { quantity } },
          { url: `/api/cart/product/${encodeURIComponent(productId)}`, body: { qty: quantity } },
        ]
      : []),
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      const res = await api.put(attempt.url, attempt.body, authConfig);
      return normalizeCart(res.data);
    } catch (err) {
      lastErr = err;
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status != null && status !== 400 && status !== 404 && status !== 422) {
          break;
        }
      } else {
        break;
      }
    }
  }

  if (axios.isAxiosError(lastErr)) {
    const raw = lastErr.response?.data;
    const msg =
      raw && typeof raw === 'object' && 'message' in raw && typeof (raw as { message?: unknown }).message === 'string'
        ? (raw as { message: string }).message
        : lastErr.message || 'Could not update item quantity.';
    throw new Error(msg);
  }

  throw new Error('Could not update item quantity.');
}

export async function removeCartItem(itemId: string, accessToken?: string): Promise<CartState> {
  const res = await api.delete(`/api/cart/${encodeURIComponent(itemId)}`, await withAuth(accessToken));
  return normalizeCart(res.data);
}

export async function clearCart(accessToken?: string): Promise<CartState> {
  const res = await api.delete('/api/cart', await withAuth(accessToken));
  return normalizeCart(res.data);
}
