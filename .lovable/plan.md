## Plan: Add "premium private chat" features (notifications + themes + love actions + polished UI)

I’ll upgrade the existing app into a richer couple-focused experience while preserving the current room-code flow and realtime behavior.

### 1) Backend schema updates (minimal but scalable)
- Create a new migration to extend chat capabilities:
  - Add `theme` support per room (e.g. `chat_rooms.theme` with safe default such as `classic`).
  - Add message classification for richer UI interactions (e.g. `chat_messages.message_type` default `text`, with optional `love_ping`).
  - Optionally add lightweight metadata field for future effects (`chat_messages.metadata jsonb default '{}'`).
- Keep existing message history trim trigger (last 100 messages) unchanged.
- Update RLS policies (if needed) to allow safe updates to the new room theme field and inserts of new message types.
- Preserve no-login architecture and max 5 participant constraints.

### 2) Realtime + notification behavior
- Add browser notification support in frontend:
  - Request notification permission in-chat (non-blocking CTA).
  - Trigger notification when a new message arrives and the tab is backgrounded or unfocused.
  - Include sender name + message preview.
- Add a clear fallback toast if permission is denied.
- Keep this lightweight (no heavy native app setup) and aligned with current web app architecture.

### 3) Theme system (user-visible)
- Add a theme switcher in chat header with multiple styles (e.g. Classic, Romantic, Midnight).
- Apply selected theme consistently to:
  - Chat background/surfaces
  - Message bubble colors
  - Accent/buttons/reaction pills
- Persist theme selection so room appearance remains consistent after refresh/rejoin.

### 4) Love-focused interactions
- Add a dedicated “Love Ping” quick action for partner/groups:
  - One tap sends a special love message (heart-focused style + subtle animation).
  - Distinct visual treatment from regular text messages.
- Expand reaction strip with stronger couple-friendly set (e.g. ❤️ 💋 🫶 🥰 💖) while keeping existing reactions.
- Ensure reaction toggling and counts continue to work in realtime.

### 5) UI redesign for “unique” look (mobile-first)
- Refine entry and chat screens with a more distinctive, modern style:
  - Better header hierarchy and room identity chip
  - More polished message cards (spacing, corners, gradient accents)
  - Sticky composer with better affordances
  - Cleaner online indicator and participant display
- Improve responsiveness for 390x844 viewport first, then scale up.
- Keep the design minimal and fast (no heavy visual bloat).

### 6) Typing + seen indicator upgrades
- Keep existing typing/read infrastructure, but improve UX clarity:
  - More prominent typing state near composer
  - Seen indicator as “Seen by X” with improved formatting and timing behavior
- Tighten debounce/update logic to reduce noisy typing flicker.
- Ensure indicators remain correct during joins/leaves and message bursts.

---

## Technical details (implementation-oriented)
- **Files to update**:
  - `supabase/migrations/*` (new migration for theme/message-type)
  - `src/pages/Index.tsx` (feature implementation + UI refresh)
  - optionally `src/index.css` (theme tokens/variables)
- **Data model direction**:
  - Room-level theme for shared visual identity.
  - Message-level type for special “love ping” rendering.
- **No auth changes**:
  - Current code-based anonymous room model stays as-is.
- **Performance**:
  - Maintain 100-message cap and lightweight realtime listeners.
- **Backward compatibility**:
  - Existing rooms/messages continue working via sensible defaults.

---

## What you’ll get after implementation
- Push-style browser alerts for new messages
- Theme customization in chat
- Special love emoji/ping interaction for partner
- More unique and polished UI
- Improved typing indicator and seen indicator presentation
- All features still realtime and optimized for small private rooms