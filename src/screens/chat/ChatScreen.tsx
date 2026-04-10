import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '@config/env';
import type { MainStackParamList } from '@navigation/types';
import { useAuth } from '@store/AuthContext';
import { getUserFacingApiMessage } from '@api/userFacingError';
import {
  createOrGetChat,
  getChat,
  listChats,
  markChatRead,
  sendChatMessage,
  uploadChatAttachment,
  type ChatThread,
} from '@api/chat';
import { resolveMediaUrl } from '@lib/mediaUrl';
import { font, lh, track } from '@theme/typography';

type ChatRoute = RouteProp<MainStackParamList, 'Chat'>;

const POLL_MS = 4500;
/** Input bar inset — Chat is a stack screen (no bottom tab bar). */
const INPUT_BAR_EXTRA = 12;

function prettyTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function latestMessageText(thread: ChatThread): string {
  if (thread.lastMessage && thread.lastMessage.trim()) return thread.lastMessage;
  const m = thread.messages[thread.messages.length - 1];
  if (!m) return 'No messages yet';
  return m.content?.trim() || (m.attachments?.length ? 'Attachment' : 'Message');
}

function getThreadUnreadCount(thread: ChatThread, userId: string): number {
  const raw = thread.unreadCount && userId ? Number(thread.unreadCount[userId] ?? 0) : 0;
  return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
}

export function ChatScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList, 'Chat'>>();
  const route = useRoute<ChatRoute>();
  const { user, tokens } = useAuth();
  const myId = typeof user?._id === 'string' ? user._id : '';
  const token = tokens?.accessToken;

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<ChatThread | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [pendingAttachmentUri, setPendingAttachmentUri] = useState<string | null>(null);
  const [typingByOther, setTypingByOther] = useState(false);
  const [highlightThreadId, setHighlightThreadId] = useState<string | null>(null);
  const [isTypingSelf, setIsTypingSelf] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const listLoadedRef = useRef(false);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activePeerName = useMemo(() => {
    if (!activeThread) return 'Chat';
    const other = activeThread.participants.find((p) => p._id !== myId);
    return activeThread.shop?.shopName || other?.fullName || activeThread.name || 'Chat';
  }, [activeThread, myId]);

  const refreshThreads = useCallback(async () => {
    if (!token) return;
    setIsLoadingList(true);
    try {
      const next = await listChats(token);
      setThreads(next.sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '')));
      setErrorText(null);
    } catch (e) {
      setErrorText(getUserFacingApiMessage(e, 'Could not load chats.'));
    } finally {
      setIsLoadingList(false);
    }
  }, [token]);

  const openThread = useCallback(
    async (threadId: string) => {
      if (!token) return;
      setActiveThreadId(threadId);
      setIsLoadingThread(true);
      try {
        const t = await getChat(threadId, token);
        const sorted = [...(t.messages ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        setActiveThread({ ...t, messages: sorted });
        setErrorText(null);
        void markChatRead(threadId, token);
        socketRef.current?.emit('join_chat', threadId);
      } catch (e) {
        setErrorText(getUserFacingApiMessage(e, 'Could not open this chat.'));
      } finally {
        setIsLoadingThread(false);
      }
    },
    [token],
  );

  const bootstrapFromCta = useCallback(async () => {
    if (!token || !route.params || !route.params.sellerId) return;
    try {
      const thread = await createOrGetChat(
        {
          sellerId: route.params.sellerId,
          productId: route.params.productId,
          shopId: route.params.shopId,
        },
        token,
      );
      setThreads((prev) => {
        const without = prev.filter((t) => t._id !== thread._id);
        return [thread, ...without];
      });
      setHighlightThreadId(thread._id);
      navigation.setParams(undefined);
    } catch (e) {
      setErrorText(getUserFacingApiMessage(e, 'Could not open seller chat.'));
    }
  }, [token, route.params, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!listLoadedRef.current) {
        listLoadedRef.current = true;
        void refreshThreads();
      } else {
        void refreshThreads();
      }
      return () => {
        if (activeThreadId) socketRef.current?.emit('leave_chat', activeThreadId);
      };
    }, [refreshThreads, activeThreadId]),
  );

  useEffect(() => {
    if (!token) return;
    const socket = io(API_BASE_URL, {
      transports: ['websocket'],
      auth: { token },
    });
    socketRef.current = socket;
    socket.on('new_message', (payload: { chatId?: string; message?: ChatThread['messages'][number] }) => {
      const chatId = payload.chatId;
      const msg = payload.message;
      if (!chatId || !msg) return;
      setThreads((prev) =>
        prev
          .map((t) =>
            t._id === chatId
              ? { ...t, lastMessage: msg.content || 'Message', lastMessageAt: msg.timestamp || new Date().toISOString() }
              : t,
          )
          .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '')),
      );
      setActiveThread((prev) => {
        if (!prev || prev._id !== chatId) return prev;
        if (prev.messages.some((m) => m._id === msg._id)) return prev;
        return { ...prev, messages: [...prev.messages, msg].sort((a, b) => a.timestamp.localeCompare(b.timestamp)) };
      });
    });
    socket.on('user_typing', (payload: { chatId?: string; userId?: string }) => {
      if (!activeThreadId || payload.chatId !== activeThreadId) return;
      if (payload.userId && payload.userId === myId) return;
      setTypingByOther(true);
    });
    socket.on('user_stopped_typing', (payload: { chatId?: string; userId?: string }) => {
      if (!activeThreadId || payload.chatId !== activeThreadId) return;
      if (payload.userId && payload.userId === myId) return;
      setTypingByOther(false);
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, activeThreadId, myId]);

  useEffect(() => {
    if (!token) return;
    void bootstrapFromCta();
  }, [bootstrapFromCta, token]);

  useEffect(() => {
    if (!token || !activeThreadId) return;
    const id = setInterval(() => {
      void getChat(activeThreadId, token).then((t) =>
        setActiveThread({ ...t, messages: [...(t.messages ?? [])].sort((a, b) => a.timestamp.localeCompare(b.timestamp)) }),
      );
    }, POLL_MS);
    return () => clearInterval(id);
  }, [activeThreadId, token]);

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    };
  }, []);

  const onDraftChange = (text: string) => {
    setDraft(text);
    if (!activeThreadId) return;
    if (!isTypingSelf) {
      setIsTypingSelf(true);
      socketRef.current?.emit('typing_start', activeThreadId);
    }
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('typing_stop', activeThreadId);
      setIsTypingSelf(false);
    }, 900);
  };

  const onPickAttachment = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert('Photos', 'Allow photo library access to attach images.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.85,
      allowsMultipleSelection: false,
    });
    if (!picked.canceled && picked.assets[0]?.uri) {
      setPendingAttachmentUri(picked.assets[0].uri);
    }
  };

  const onSend = async () => {
    if (!token || !activeThreadId || isSending) return;
    if (!draft.trim() && !pendingAttachmentUri) return;
    setIsSending(true);
    const text = draft.trim();
    setDraft('');
    try {
      let attachments: string[] = [];
      if (pendingAttachmentUri) {
        setIsUploadingAttachment(true);
        const uploadedUrl = await uploadChatAttachment(pendingAttachmentUri, token);
        attachments = [uploadedUrl];
      }
      const payload = {
        chatId: activeThreadId,
        content: text,
        type: attachments.length > 0 && !text ? 'image' : 'text',
        attachments,
      } as const;
      socketRef.current?.emit('send_message', payload);
      const msg = await sendChatMessage(
        activeThreadId,
        { content: text, type: payload.type, attachments: payload.attachments },
        token,
      );
      setActiveThread((prev) =>
        prev ? { ...prev, messages: [...prev.messages, msg].sort((a, b) => a.timestamp.localeCompare(b.timestamp)) } : prev,
      );
      setThreads((prev) =>
        prev
          .map((t) =>
            t._id === activeThreadId ? { ...t, lastMessage: msg.content, lastMessageAt: msg.timestamp } : t,
          )
          .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '')),
      );
      setPendingAttachmentUri(null);
    } catch (e) {
      if (text) setDraft(text);
      setErrorText(getUserFacingApiMessage(e, 'Message failed. Please try again.'));
    } finally {
      setIsUploadingAttachment(false);
      socketRef.current?.emit('typing_stop', activeThreadId);
      setIsTypingSelf(false);
      setIsSending(false);
    }
  };

  const getMyMessageStatus = (messageId: string): 'Read' | 'Sent' => {
    if (!activeThread || !myId) return 'Sent';
    const msg = activeThread.messages.find((m) => m._id === messageId);
    if (!msg) return 'Sent';
    const readBy = msg.readBy ?? [];
    const hasReadByOther = readBy.some((entry) => entry.user && entry.user !== myId);
    return hasReadByOther ? 'Read' : 'Sent';
  };

  const renderList = () => (
    <View style={styles.listWrap}>
      <View style={[styles.listHeader, { paddingTop: Math.max(insets.top, 10) }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.listBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color="#111827" />
        </Pressable>
        <View style={styles.listHeaderText}>
          <Text style={styles.screenTitle}>Inbox</Text>
          <Text style={styles.screenSubtitle}>Your recent conversations</Text>
        </View>
      </View>
      {isLoadingList ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
      <FlatList
        data={threads}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 120 + insets.bottom }}
        renderItem={({ item }) => {
          const other = item.participants.find((p) => p._id !== myId);
          const name = item.shop?.shopName || other?.fullName || 'Conversation';
          const unread = getThreadUnreadCount(item, myId);
          const avatarUri =
            resolveMediaUrl(item.shop?.logo) ||
            resolveMediaUrl(other?.avatar) ||
            undefined;
          return (
            <Pressable style={styles.threadRow} onPress={() => void openThread(item._id)}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarStub}>
                  <Ionicons name="person" size={14} color="#14532d" />
                </View>
              )}
              <View style={styles.threadMeta}>
                <Text style={styles.threadName} numberOfLines={1}>
                  {name}
                </Text>
                {highlightThreadId === item._id ? <Text style={styles.newThreadHint}>New conversation</Text> : null}
                <Text style={styles.threadPreview} numberOfLines={1}>
                  {latestMessageText(item)}
                </Text>
              </View>
              <View style={styles.threadRightMeta}>
                <Text style={styles.threadTime}>{prettyTime(item.lastMessageAt)}</Text>
                {unread > 0 ? (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadBadgeText}>{unread > 99 ? '99+' : String(unread)}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={!isLoadingList ? <Text style={styles.empty}>No conversations yet.</Text> : null}
      />
    </View>
  );

  const renderThread = () => (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.threadWrap}>
      <View style={[styles.threadHeader, { paddingTop: Math.max(insets.top, 8) }]}>
        <Pressable style={styles.backBtn} onPress={() => setActiveThreadId(null)}>
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.threadHeaderTitle} numberOfLines={1}>
          {activePeerName}
        </Text>
        <View style={styles.backBtn} />
      </View>
      {(route.params?.productTitle || activeThread?.product?.title) && (
        <View style={styles.productContextCard}>
          {(() => {
            const imageUri =
              resolveMediaUrl(route.params?.productImage) ||
              resolveMediaUrl(activeThread?.product?.images?.[0]) ||
              undefined;
            return imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.productContextImage} />
            ) : (
              <View style={styles.productContextImageFallback}>
                <Ionicons name="pricetag-outline" size={14} color="#14532d" />
              </View>
            );
          })()}
          <Text style={styles.productContextText} numberOfLines={1}>
            Product: {route.params?.productTitle || activeThread?.product?.title}
          </Text>
        </View>
      )}
      {typingByOther ? <Text style={styles.typingHint}>{activePeerName} is typing...</Text> : null}

      {isLoadingThread ? <ActivityIndicator style={{ marginTop: 14 }} /> : null}
      <FlatList
        data={activeThread?.messages ?? []}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 100 + insets.bottom, paddingTop: 8 }}
        renderItem={({ item }) => {
          const mine = item.sender === myId;
          return (
            <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
              {item.attachments?.[0] ? (
                <Image source={{ uri: resolveMediaUrl(item.attachments[0]) || item.attachments[0] }} style={styles.bubbleImage} />
              ) : null}
              <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.content || ' '}</Text>
              <View style={styles.bubbleMeta}>
                <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>{prettyTime(item.timestamp)}</Text>
                {mine ? <Text style={[styles.bubbleStatus, mine && styles.bubbleStatusMine]}>{getMyMessageStatus(item._id)}</Text> : null}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={!isLoadingThread ? <Text style={styles.empty}>Start this conversation.</Text> : null}
      />

      <View style={[styles.inputBar, { paddingBottom: Math.max(10, insets.bottom + INPUT_BAR_EXTRA) }]}>
        <Pressable style={styles.attachBtn} hitSlop={8} onPress={() => void onPickAttachment()}>
          <Ionicons name="add" size={18} color="#14532d" />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={onDraftChange}
          placeholder="Type your message..."
          placeholderTextColor="#9ca3af"
          style={styles.input}
          multiline
        />
        <Pressable
          style={[styles.sendBtn, (!draft.trim() && !pendingAttachmentUri) || isSending ? styles.sendBtnDisabled : null]}
          onPress={() => void onSend()}
          disabled={isSending || (!draft.trim() && !pendingAttachmentUri)}
        >
          <Ionicons name="send" size={16} color="#ffffff" />
        </Pressable>
      </View>
      {pendingAttachmentUri ? (
        <View style={[styles.attachPreview, { bottom: Math.max(56, insets.bottom + INPUT_BAR_EXTRA + 52) }]}>
          <Image source={{ uri: pendingAttachmentUri }} style={styles.attachPreviewImage} />
          <Text style={styles.attachPreviewText}>{isUploadingAttachment ? 'Uploading image...' : 'Image attached'}</Text>
          <Pressable onPress={() => setPendingAttachmentUri(null)} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#6b7280" />
          </Pressable>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );

  return (
    <View style={styles.root}>
      {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
      {activeThreadId ? renderThread() : renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8F9F8' },
  error: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#b91c1c',
    textAlign: 'center',
    marginTop: 8,
    marginHorizontal: 12,
  },
  listWrap: { flex: 1, paddingHorizontal: 12, paddingTop: 12 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    gap: 4,
  },
  listBack: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  listHeaderText: { flex: 1 },
  screenTitle: { fontFamily: font.display, fontSize: 26, letterSpacing: track.display, color: '#111827' },
  screenSubtitle: {
    marginTop: 4,
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 10,
    marginBottom: 8,
  },
  avatarStub: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e5e7eb',
  },
  threadMeta: { flex: 1, minWidth: 0, marginLeft: 10 },
  threadName: { fontFamily: font.emphasis, fontSize: 13, color: '#111827' },
  threadPreview: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#6b7280',
    marginTop: 5,
  },
  newThreadHint: {
    marginTop: 2,
    fontFamily: font.emphasis,
    fontSize: 10,
    color: '#15803d',
  },
  threadTime: { fontFamily: font.body, fontSize: 10, color: '#6b7280', marginLeft: 8 },
  threadRightMeta: { alignItems: 'flex-end', marginLeft: 8, minWidth: 34 },
  unreadBadge: {
    marginTop: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
  },
  empty: {
    marginTop: 20,
    textAlign: 'center',
    fontFamily: font.body,
    fontSize: 13,
    color: '#6b7280',
  },
  threadWrap: { flex: 1 },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadHeaderTitle: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
    fontFamily: font.emphasis,
    fontSize: 15,
    color: '#111827',
  },
  productContextCard: {
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  productContextImage: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#d1d5db',
  },
  productContextImageFallback: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productContextText: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.emphasis,
    fontSize: 12,
    color: '#14532d',
  },
  typingHint: {
    marginHorizontal: 12,
    marginBottom: 4,
    fontFamily: font.body,
    fontSize: 11,
    color: '#6b7280',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#14532d' },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5e7eb' },
  bubbleText: { fontFamily: font.body, fontSize: 13, color: '#111827' },
  bubbleTextMine: { color: '#ffffff' },
  bubbleImage: {
    width: 180,
    height: 140,
    borderRadius: 10,
    backgroundColor: '#d1d5db',
    marginBottom: 6,
  },
  bubbleMeta: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  bubbleTime: { marginTop: 4, fontFamily: font.body, fontSize: 9, color: '#6b7280' },
  bubbleTimeMine: { color: '#d1fae5' },
  bubbleStatus: { fontFamily: font.body, fontSize: 9, color: '#6b7280' },
  bubbleStatusMine: { color: '#d1fae5' },
  inputBar: {
    borderTopWidth: 0,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13, 1.3),
    color: '#111827',
    backgroundColor: '#f8fafc',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#14532d',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  sendBtnDisabled: {
    backgroundColor: '#9ca3af',
  },
  attachPreview: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attachPreviewImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#d1d5db',
  },
  attachPreviewText: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
});
