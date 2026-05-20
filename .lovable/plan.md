## Goal
Redesign the mobile private chat UI into a simpler, modern, premium Instagram-style chat experience with better usable space, tighter density, and cleaner settings.

## What will be changed (UI only)
1. **Mobile-first layout rebalance**
   - Reduce vertical footprint of header and utility rows so more messages are visible by default.
   - Make the chat column spacing tighter and more consistent.
   - Keep desktop behavior stable while prioritizing mobile proportions.

2. **Keyboard-open usability improvements**
   - Adjust chat container/message area sizing to preserve visible conversation space when the keyboard opens.
   - Keep the composer pinned and compact without pushing messages out of view.
   - Refine padding and separator usage around typing indicator/composer for better space efficiency.

3. **Member list compression**
   - Convert the current room-members row into a more compact treatment (single-line, horizontally scrollable chips or condensed avatars + count).
   - Reduce chip size, spacing, and label prominence so it no longer dominates vertical space.

4. **Bubble and typography downsizing**
   - Reduce message bubble padding, corner heaviness, and max width for a lighter visual rhythm.
   - Lower message text, sender, and timestamp font sizes to match premium chat density.
   - Tighten inter-message spacing for a cleaner feed.

5. **Consistency and visual cleanup**
   - Standardize radii, spacing steps, and text hierarchy across header, messages, and composer.
   - Remove crowded feel by simplifying visual noise while preserving theme support and existing behavior.

6. **Add Clear chat in Settings**
   - Add a clearly labeled destructive action in Settings: **Clear chat**.
   - Implement a confirmation dialog before clearing.
   - Clear only messages for the current room, refresh local message state immediately, and keep room membership/settings intact.

## Files to update
- `src/pages/Index.tsx`
  - Rework mobile layout density (header/member strip/message list/composer).
  - Add clear-chat action and confirmation flow in Settings.
  - Add clear-chat handler for room-scoped message deletion and UI state refresh.
- `src/index.css`
  - Refine chat utility classes for compact spacing, bubble sizing, typography scale, and mobile ergonomics.
  - Add/adjust styles for compact member row and destructive clear-chat button state.

## Technical details
- No backend schema changes required; reuse existing message table operations.
- Preserve current theme switching, typing indicator behavior, reads/delivered status, and realtime subscriptions.
- Keep styling token-based with semantic classes and HSL variables.
- Ensure destructive action uses clear confirmation and does not affect room metadata or membership.
