## Goal
Add modern private-chat capabilities (dark mode + custom themes, image sharing, voice notes, online/offline presence, and automated privacy cleanup) while keeping the app lightweight, fast, mobile-friendly, and privacy-focused.

## Scope
1. **Theme system upgrade (dark mode + custom themes)**
   - Expand room theme options and keep room-wide synchronization in realtime.
   - Ensure dark mode is explicit and polished, not only implied by the current “midnight” style.
   - Keep transitions lightweight and mobile-safe.

2. **Image sharing (privacy-first)**
   - Add image message support to the composer and message list.
   - Upload images to backend file storage with room-scoped metadata.
   - Validate file type/size, compress or reject oversized files, and render optimized previews.
   - Treat images as ephemeral content and include them in 24h auto-delete.

3. **Voice notes (30-second max)**
   - Add press-and-hold / tap-to-record mobile-friendly voice-note control.
   - Enforce a hard 30s recording limit client-side.
   - Store audio files in backend storage and send as message entries with duration metadata.
   - Include voice notes in the same 24h auto-delete policy.

4. **Presence improvements (online/offline status)**
   - Keep `room_members.is_online` + `last_seen_at` as the source of truth.
   - Improve UI presence indicators in member strip and optional status text.
   - Tighten presence updates on join, leave, tab close, and reconnect paths.

5. **Automatic privacy cleanup jobs**
   - Auto-delete all message rows older than 24 hours (text + image + voice metadata).
   - Auto-delete rooms inactive for 7 days, with cascading cleanup for members/reactions/reads/messages.
   - Use scheduled backend jobs and lightweight cleanup functions for predictable performance.

## Database & backend changes
- Add storage bucket(s) + secure access policies for chat media uploads.
- Extend `chat_messages.message_type` to support `image` and `voice_note`.
- Add/confirm metadata structure for media payloads (file path, mime type, size, duration).
- Add SQL cleanup functions:
  - `delete_expired_chat_messages()` for 24h expiry
  - `delete_inactive_rooms()` for 7-day inactivity purge
- Schedule recurring cleanup via cron + HTTP or SQL invocation, optimized for small batch deletes.
- Ensure RLS remains privacy-safe and only allows media operations tied to valid room membership.

## Frontend changes
- `src/pages/Index.tsx`
  - Extend composer with image picker and voice note recording/send flow.
  - Render image and audio message cards inside existing message feed.
  - Show clear online/offline signals in compact member list.
  - Add any additional theme options in settings and apply instantly.
- `src/index.css`
  - Add styles for media bubbles, audio controls, recording state, and stronger dark-mode polish.
  - Keep semantic token usage and maintain dense, mobile-first spacing.

## Performance and privacy guardrails
- Keep payloads small (image size limits + short voice notes).
- Keep UI interactions non-blocking (optimistic insert where safe, async media upload feedback).
- Delete media files from storage when corresponding messages expire or room is purged.
- Avoid heavy client libraries; prefer native browser APIs for recording/playback.

## Technical details
- Use existing realtime subscriptions and extend message rendering based on `message_type`.
- Keep the app anonymous/no-signup as currently designed, but preserve strict room-scoped checks.
- Implement cleanup in backend-native scheduled jobs so users do not need open clients for deletion.
- Maintain current mobile ergonomics and compact premium visual language.
