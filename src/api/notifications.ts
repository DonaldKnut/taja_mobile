import { api, buildAuthHeaders } from './client';

export type NotificationType =
  | 'order'
  | 'message'
  | 'review'
  | 'payment'
  | 'system'
  | 'promotion'
  | 'chat'
  | 'shop';

export type AppNotification = {
  _id: string;
  user?: string;
  type?: NotificationType;
  title: string;
  message: string;
  link?: string;
  actionUrl?: string;
  read?: boolean;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  imageUrl?: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
};

export type NotificationsListResponse = {
  notifications: AppNotification[];
  pagination: { page: number; limit: number; total: number; pages: number };
  unreadCount: number;
};

type Envelope<T> = { success?: boolean; message?: string; data?: T };

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken.trim()) };
  }
  return undefined;
}

function unwrap<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'data' in (raw as object)) {
    return ((raw as Envelope<T>).data ?? (raw as T)) as T;
  }
  return raw as T;
}

export async function getNotifications(input: {
  page?: number;
  limit?: number;
  unread?: boolean;
  type?: NotificationType;
  accessToken?: string;
}): Promise<NotificationsListResponse> {
  const res = await api.get('/api/notifications', {
    ...(authConfig(input.accessToken) ?? {}),
    params: {
      page: input.page ?? 1,
      limit: input.limit ?? 20,
      unread: input.unread ? 'true' : undefined,
      type: input.type || undefined,
    },
  });
  const data = unwrap<NotificationsListResponse | { notifications?: AppNotification[]; unreadCount?: number }>(
    res.data,
  );
  const notifications = Array.isArray((data as { notifications?: AppNotification[] }).notifications)
    ? (data as { notifications: AppNotification[] }).notifications
    : [];
  const pagination = (data as { pagination?: NotificationsListResponse['pagination'] }).pagination;
  return {
    notifications,
    unreadCount: Number((data as { unreadCount?: number }).unreadCount ?? 0),
    pagination: {
      page: pagination?.page ?? 1,
      limit: pagination?.limit ?? 20,
      total: pagination?.total ?? notifications.length,
      pages: pagination?.pages ?? 1,
    },
  };
}

export async function markNotificationRead(notificationId: string, read: boolean, accessToken?: string): Promise<void> {
  await api.put(`/api/notifications/${notificationId}`, { read }, authConfig(accessToken));
}

export async function deleteNotification(notificationId: string, accessToken?: string): Promise<void> {
  await api.delete(`/api/notifications/${notificationId}`, authConfig(accessToken));
}

export async function markAllNotificationsRead(accessToken?: string): Promise<number> {
  const res = await api.put('/api/notifications/mark-all-read', {}, authConfig(accessToken));
  const data = unwrap<{ updatedCount?: number }>(res.data);
  return Number(data?.updatedCount ?? 0);
}

export async function clearAllNotifications(accessToken?: string): Promise<number> {
  const res = await api.delete('/api/notifications/clear-all', authConfig(accessToken));
  const data = unwrap<{ deletedCount?: number }>(res.data);
  return Number(data?.deletedCount ?? 0);
}
