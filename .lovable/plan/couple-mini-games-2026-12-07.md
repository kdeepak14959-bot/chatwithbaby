# Couple Mini Games

Add two lightweight games inside the existing joined-room chat without changing message history or chat behavior.

## User experience
- Add a 🎮 Games button beside the chat composer; keep the game panel usable on mobile.
- Tic Tac Toe: choose two room members, show live turns and moves, keep each player’s score, and offer a rematch.
- Truth or Dare: alternate between the same two players, share prompts and progress live, and let the next player draw a truth or dare.
- Use the room’s existing visual theme with a playful, affectionate treatment and reduced-motion-aware win feedback.
- Only show and enable games after the current visitor has joined the room.

## Technical details
- Add one room-scoped game-state record and member-token-checked read/write database functions; leave chat tables and history untouched.
- Send data-free update pings through the already joined room channel; clients refetch state through the membership-checked function.
- Keep game rules and prompt helpers in focused frontend logic and add tests for Tic Tac Toe turn/win/tie and rematch behavior.
- Record the game persistence and synchronization boundary in `AGENTS.md`.

## Verification
- Run focused game logic tests and verify the joined-room game flow, mobile layout, and existing chat composer in the live preview.
