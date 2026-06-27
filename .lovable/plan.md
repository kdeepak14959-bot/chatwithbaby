## Goal
Make the theme system truly dynamic so switching Classic/Romantic/Midnight/Secret immediately changes the **actual chat UI** (background, header, message bubbles, composer, controls, status chips), not just the selected option state.

## Implementation Plan
1. **Audit and isolate non-dynamic styling in chat surface**
   - Review the chat screen markup/classes and identify hardcoded color usages or global tokens (`bg-background`, `text-foreground`, `border-border`, fixed HSL values) that bypass chat theme variables.
   - Keep structural/layout classes unchanged; only replace color/styling hooks needed for theming.

2. **Standardize theme tokens by UI zone**
   - Expand/normalize CSS variables in `chat-shell` + per-theme classes so each theme defines a full token set for:
     - app background layers
     - header background + text
     - card/glass surfaces + borders
     - own/peer message bubbles + text
     - composer/input/buttons/icons
     - member chips + online/offline indicators
     - muted/supporting text and subtle shadows/glows
   - Ensure every token has a distinct value profile per theme matching your style brief.

3. **Map component classes to theme tokens everywhere in-room**
   - Update `Index.tsx` class usage so all in-room visual pieces consume themed utility classes/CSS vars instead of static palette classes.
   - Keep behavior logic unchanged (chat, presence, media, typing, etc.); only visual bindings are adjusted.

4. **Make each theme visually distinct by design intent**
   - **Classic:** bright neutral canvas, soft gray bubbles, light professional header/surfaces.
   - **Romantic:** warm pink/orange gradients, pastel background glow, cute soft highlights.
   - **Midnight:** deep navy/black base, neon blue/purple accents, high-contrast white text.
   - **Secret:** deep green/black stealth palette, matrix-like green glow accents, cyber-dark surfaces.

5. **Fix theme-switch feedback and consistency**
   - Keep current switch animation, but ensure transition applies to all tokenized surfaces so the whole chat visibly morphs on switch.
   - Verify no stale style from previous theme lingers after switching.

6. **Validation pass in preview**
   - Manually verify all four themes on the in-room screen:
     - app background changes
     - header style changes
     - both message bubble types change
     - composer/input/button colors change
     - member/status chips adapt
   - Confirm mobile-friendly readability/contrast in each theme.

## Technical Notes
- Primary files: `src/index.css`, `src/pages/Index.tsx`.
- No backend/data model changes needed.
- Scope is visual theming only; chat features and logic remain untouched.