import { api, buildAuthHeaders } from './client';

type Envelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

export type ChatUser = {
  _id: string;
  fullName: string;
  avatar?: string;
};

export type ChatMessage = {
  _id: string;
  sender: string;
  content: string;
  type: 'text' | 'image' | 'product' | 'order';
  attachments?: string[];
  timestamp: string;
  readBy?: Array<{ user: string; readAt?: string }>;
};

export type ChatThread = {
  _id: string;
  participants: ChatUser[];
  product?: { _id: string; title: string; images?: string[]; price?: number; slug?: string };
  shop?: { _id: string; shopName: string; shopSlug?: string; logo?: string };
  messages: ChatMessage[];
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: Record<string, number>;
  isGroup?: boolean;
  name?: string;
};

function authConfig(accessToken?: string) {
  if (typeof accessToken === 'string' && accessToken.trim()) {
    return { headers: buildAuthHeaders(accessToken) };
  }
  return undefined;
}

function unwrap<T>(raw: unknown): T {
  const env = (raw && typeof raw === 'object' ? raw : {}) as Envelope<T>;
  return (env.data ?? (raw as T)) as T;
}

function toErrorMessage(raw: unknown, fallback: string): string {
  if (raw && typeof raw === 'object' && 'message' in raw && typeof (raw as { message?: unknown }).message === 'string') {
    const msg = (raw as { message: string }).message.trim();
    if (msg) return msg;
  }
  return fallback;
}

export async function listChats(accessToken?: string): Promise<ChatThread[]> {
  const res = await api.get('/api/chat', authConfig(accessToken));
  const data = unwrap<ChatThread[] | { chats?: ChatThread[] }>(res.data);
  if (Array.isArray(data)) return data;
  return Array.isArray(data.chats) ? data.chats : [];
}

export async function createOrGetChat(
  input: { sellerId?: string; productId?: string; shopId?: string },
  accessToken?: string,
): Promise<ChatThread> {
  const res = await api.post('/api/chat', input, authConfig(accessToken));
  const data = unwrap<ChatThread>(res.data);
  if (!data?._id) throw new Error(toErrorMessage(res.data, 'Could not open chat.'));
  return data;
}

export async function getChat(chatId: string, accessToken?: string): Promise<ChatThread> {
  const res = await api.get(`/api/chat/${encodeURIComponent(chatId)}`, authConfig(accessToken));
  const data = unwrap<ChatThread>(res.data);
  if (!data?._id) throw new Error(toErrorMessage(res.data, 'Could not load conversation.'));
  return data;
}

export async function sendChatMessage(
  chatId: string,
  input: { content?: string; type?: 'text' | 'image' | 'product' | 'order'; attachments?: string[] },
  accessToken?: string,
): Promise<ChatMessage> {
  const res = await api.post(
    `/api/chat/${encodeURIComponent(chatId)}/messages`,
    {
      content: input.content ?? '',
      type: input.type ?? 'text',
      attachments: input.attachments ?? [],
    },
    authConfig(accessToken),
  );
  const data = unwrap<ChatMessage | { message?: ChatMessage }>(res.data);
  if ('_id' in (data as object)) return data as ChatMessage;
  if ((data as { message?: ChatMessage }).message?._id) return (data as { message: ChatMessage }).message;
  throw new Error(toErrorMessage(res.data, 'Could not send message.'));
}

export async function markChatRead(chatId: string, accessToken?: string): Promise<void> {
  await api.put(`/api/chat/${encodeURIComponent(chatId)}/read`, {}, authConfig(accessToken));
}

export async function uploadChatAttachment(fileUri: string, accessToken?: string): Promise<string> {
  const filename = fileUri.split('/').pop() || `chat-${Date.now()}.jpg`;
  const ext = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() : 'jpg';
  const mime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';

  const form = new FormData();
  form.append('type', 'general');
  form.append(
    'file',
    {
      uri: fileUri,
      name: filename,
      type: mime,
    } as never,
  );

  const cfg = authConfig(accessToken);
  const headers = {
    ...(cfg?.headers ?? {}),
    'Content-Type': 'multipart/form-data',
  };
  const res = await api.post('/api/upload', form, { headers });
  const data = unwrap<
    | { url?: string; secureUrl?: string }
    | { file?: { url?: string; secureUrl?: string } }
    | { urls?: string[] }
  >(res.data);

  const url =
    ('url' in (data as object) && ((data as { url?: string }).url || (data as { secureUrl?: string }).secureUrl)) ||
    ((data as { file?: { url?: string; secureUrl?: string } }).file?.secureUrl ??
      (data as { file?: { url?: string; secureUrl?: string } }).file?.url) ||
    ((data as { urls?: string[] }).urls?.[0] ?? '');

  if (!url) throw new Error(toErrorMessage(res.data, 'Upload failed.'));
  return url;
}
