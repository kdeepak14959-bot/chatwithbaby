## Goal
Redesign the current private chat room interface into a premium, emotional, modern experience while preserving all current behavior and data flow.

## What will be changed (UI only)
1. **Visual system uplift (same structure, premium styling)**
   - Keep existing screen layout and interaction flow exactly as-is.
   - Upgrade spacing rhythm, alignment consistency, typography scale, and hierarchy.
   - Increase rounded corners to a smooth premium range (16–20px) across key surfaces.
   - Introduce refined gradients, layered soft shadows, and subtle glassmorphism surfaces.

2. **Header redesign**
   - Convert room header into a premium gradient/glass topbar.
   - Replace plain online text badge with compact overlapping avatars + online count chip.
   - Restyle Alerts and Leave controls with minimal premium variants and consistent hover/focus states.
   - Add smooth micro-transitions for hover/press.

3. **Theme switcher redesign**
   - Replace current simple theme buttons with pill-style segmented toggle chips.
   - Active theme receives glow, gradient accent, and animated state transition.
   - Add smooth container/selection transition when changing theme.

4. **Chat bubble redesign**
   - Sharpen sender vs receiver contrast with distinct premium bubble treatments.
   - Use gradient treatment for self/sent bubble; keep peer bubble softer and readable.
   - Improve bubble padding, vertical spacing, timestamp readability, and metadata hierarchy.
   - Add message entry motion (fade + slight slide) for a real-time premium feel.

5. **Reaction chip redesign**
   - Convert reaction controls into cleaner rounded chips.
   - Add subtle hover scale/pop feedback and polished active state.
   - Improve spacing and color contrast across all three themes.

6. **Polish and responsiveness**
   - Preserve current mobile-first structure, improve visual quality at mobile + desktop.
   - Ensure no overlap/clipping and maintain stable element sizing.
   - Keep all current functionality untouched (room join/create, realtime chat, typing, seen, reactions, love ping, theme persistence, alerts, leave).

## Files to update
- `src/pages/Index.tsx`
  - UI class refactor only (no logic/DB contract changes).
- `src/index.css`
  - Add/adjust premium theme tokens, gradients, glass surfaces, shadows, and reusable chat utility classes.

## Technical notes
- No backend, schema, or policy changes.
- No changes to business logic, realtime subscriptions, typing/read workflows, or notifications logic.
- Keep semantic design tokens (`hsl(var(--...))`) and avoid hardcoded non-token colors in components.
- Use existing component primitives (`Button`, `Card`, `Badge`, `ScrollArea`, etc.) and evolve styling through classes/tokens.
- Animation approach: lightweight CSS transitions + existing animation utilities for message appearance.
