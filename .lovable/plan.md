## Goal
Transform the first screen into a premium Notes-style experience (Keep/Apple Notes/Notion vibe), while keeping private chat hidden until a valid secret room code is entered.

## Implementation Plan
1. **Restructure entry flow into a Notes-first shell**
   - Replace the current obvious chat landing view with a notes workspace layout (top bar, note grid/list, search/action controls, polished empty/content states).
   - Remove visible chat language from first-view UI (no “chat/join room” framing on initial load).

2. **Add a discreet private-access gate**
   - Introduce a subtle “locked/private note” access point in the Notes UI that opens a secure code prompt.
   - Keep chat inaccessible until code validation succeeds.

3. **Wire secret code validation to existing room logic**
   - Reuse current room code validation/join pipeline so only valid codes unlock chat.
   - On invalid code, keep user inside Notes surface and show clear error feedback without exposing chat UI.

4. **Control reveal states cleanly**
   - Add explicit UI state modes:
     - **Notes Mode (default)**
     - **Code Unlock Modal/Panel**
     - **Chat Mode (only after successful code check)**
   - Ensure logout/leave-room returns to Notes Mode and hides chat again.

5. **Premium Notes visual system pass**
   - Update tokens/classes for Notes mode only: neutral paper-like backgrounds, subtle depth, compact toolbar, refined cards, clean typography, professional spacing.
   - Keep existing in-chat theme system intact once unlocked.

6. **Validation checklist**
   - Verify first impression reads as a notes app, not a private chat product.
   - Verify chat cannot be reached without valid secret code.
   - Verify successful code unlock transitions into current chat room experience.
   - Verify returning/refresh behavior preserves intended privacy gating.

## Technical Notes
- Primary file: `src/pages/Index.tsx` (entry-state flow + UI composition).
- Supporting styles: `src/index.css` (Notes-mode styling tokens/components).
- No backend schema changes expected; existing room-code data and joins can be reused.