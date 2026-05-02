## Goal
Create a lightweight, private chat app where people can enter a room using a secret code (no signup/login), optimized for couples and small groups (up to 5 users), with real-time messaging and a clean, minimal interface.

## What we’ll build

### 1) Private room access (no auth)
- **Create Room flow**
  - Option A: generate a random room code.
  - Option B: set a custom room code (if available).
- **Join Room flow**
  - Enter room code + display name.
  - Validate code and let users join instantly.
- Keep the process frictionless and fast, with clear error states (invalid code, room full, code already taken).

### 2) Real-time chat experience
- Live message delivery in-room with no manual refresh.
- Basic message composer (text input + send).
- Message list with sender name, timestamp, and readable bubble layout.
- Keep and show only **recent messages** per room (not full history).

### 3) Small-group constraints and privacy behavior
- Enforce room capacity of **up to 5 participants**.
- Presence cues (who is currently in the room).
- Room-scoped isolation so users only see content from the room they joined.

### 4) V1 enhancements you selected
- **Typing indicator** (show when someone is actively typing).
- **Read receipts** (seen status per message/participant summary suitable for small groups).
- **Emoji reactions** on messages (lightweight set of common emojis).

### 5) Minimal UI/UX design
- Single-page, clean layout with two states:
  - Entry state (create/join room).
  - Chat state (messages + composer + room context).
- Minimal visual system: soft spacing, simple typography, clear hierarchy, low visual noise.
- Mobile-first behavior for comfortable use on phones.

## Technical details (implementation section)
- Use Lovable frontend with Supabase backend for:
  - Realtime subscriptions for messages, typing events, reactions, and presence.
  - Room and message persistence with recent-history retention.
- Add schema and rules for:
  - Rooms (code, capacity, metadata)
  - Participants (ephemeral identity per room)
  - Messages
  - Reactions
  - Read state
  - Typing state
- Input validation on both client and server paths (room code format, message length, display name constraints).
- Add room code generation + uniqueness checks and custom-code collision handling.
- Security-focused access controls so data is scoped to room membership and not globally readable.

## Acceptance criteria
- User can create a room with either random or custom code.
- User can join a room via code without login/signup.
- Max 5 participants enforced.
- Messages appear in real time for all room members.
- Only recent messages are retained/displayed.
- Typing indicators, read receipts, and emoji reactions work in-room.
- UI is clean, minimal, and usable on mobile and desktop.