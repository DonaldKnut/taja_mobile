# Next.js API: Chat Read Receipts Implementation Checklist

This is the backend handoff for full read/unread support used by mobile chat.

## Goal

Support:

- thread-level unread counts (for chat list + tab badge),
- message-level read receipts (for `Sent` / `Read` status on bubbles).

## Required Data Contract

## Chat thread (`GET /api/chat`, `GET /api/chat/:id`)

Each thread should include:

- `unreadCount: Record<userId, number>`
- `lastMessage`
- `lastMessageAt`
- `messages[]` (or at least in thread endpoint)

## Message object

Each message should include:

- `_id`
- `sender`
- `content`
- `type`
- `attachments[]`
- `timestamp`
- `readBy: [{ user: userId, readAt: ISODate }]`  (required for per-message read status)

## Required Backend Behavior

1. On message send:
   - append message,
   - increment unread for all participants except sender.

2. On read endpoint (`PUT /api/chat/:id/read`):
   - set current user unread count to `0`,
   - add `{ user: currentUserId, readAt: now }` to `readBy` for all unread messages not sent by current user.

3. Prevent duplicate `readBy` entries for same user/message.

4. Keep thread sorted by `lastMessageAt` in list route.

## Socket Events (server)

Already used by mobile:

- `new_message`
- `user_typing`
- `user_stopped_typing`

For best real-time read receipts, also emit:

- `messages_read` with `{ chatId, userId, readAt }`

Then clients can update read status instantly without polling.

## Endpoint Expectations (mobile)

- `GET /api/chat` -> includes `unreadCount`
- `GET /api/chat/:id` -> includes `messages.readBy`
- `PUT /api/chat/:id/read` -> performs unread reset + readBy updates

## Validation / auth

- All routes require auth middleware.
- Header must accept `Authorization: Bearer <token>`.

## Quick Test Cases

1. User A sends to User B:
   - User B thread unread increments.
2. User B opens thread:
   - unread resets to 0 for User B.
   - User A sees User B read status on prior sent messages.
3. Repeat open/read:
   - no duplicate `readBy` entries.
