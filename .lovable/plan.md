## Plan

1. **Reframe the default experience as a premium Notes app**
   - Replace the current not-in-room landing surface with a notes-first layout (toolbar, search/actions, notes grid/list, high-end spacing/typography).
   - Remove obvious chat-first wording from initial UI so the product reads like Notes on first open.

2. **Add a hidden private access path**
   - Add a subtle locked/private entry point (for example: a lock action in the toolbar or a protected note card) that opens a room-code prompt.
   - Keep this entry discreet so users don’t immediately recognize a private chat feature.

3. **Gate chat strictly behind valid secret room code**
   - Reuse existing room code validation/join flow.
   - Show chat UI only after successful validation.
   - On invalid code, stay in Notes mode with clear error feedback and no chat reveal.

4. **Implement clean mode transitions**
   - Define explicit states:
     - **Notes mode** (default)
     - **Unlock prompt** (code entry)
     - **Chat mode** (after valid code)
   - Ensure leaving room returns to Notes mode and hides chat again.

5. **Preserve existing chat behavior and themes**
   - Keep all current in-room chat functionality intact (presence, messages, media, theme switching, theme customization).
   - Limit changes to entry UX, visibility flow, and styling for the default Notes surface.

6. **Validation pass**
   - Confirm first impression looks like a premium notes app.
   - Confirm no direct chat access without valid code.
   - Confirm unlock flow reliably transitions to chat and back.

## Technical details
- **Primary files:** `src/pages/Index.tsx`, `src/index.css`
- **No database migration needed:** existing room code and join logic can be reused.
- **Scope:** frontend UX/state and styling only; backend logic remains unchanged.