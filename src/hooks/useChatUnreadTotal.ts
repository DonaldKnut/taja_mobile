import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@store/AuthContext';
import { listChats } from '@api/chat';

/** Total unread chat messages across threads (for Account tab badge). */
export function useChatUnreadTotal(): number {
  const { user, tokens } = useAuth();
  const myUserId = typeof user?._id === 'string' ? user._id : '';
  const { data: chatThreads } = useQuery({
    queryKey: ['chatThreadsBadge', tokens?.accessToken, myUserId],
    queryFn: () => listChats(tokens?.accessToken),
    enabled: Boolean(tokens?.accessToken && myUserId),
    refetchInterval: 7000,
  });
  return (chatThreads ?? []).reduce((sum, thread) => {
    const count = thread.unreadCount && myUserId ? Number(thread.unreadCount[myUserId] ?? 0) : 0;
    return sum + (Number.isFinite(count) ? Math.max(0, count) : 0);
  }, 0);
}
