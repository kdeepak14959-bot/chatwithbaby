## Goal
Add a modern top-right Settings control, move all theme controls into a Settings panel/modal, and elevate the chat UI to a premium, minimal, smooth look without changing behavior.

## What will be changed (UI only)
1. **Top-right Settings entry point**
   - Add a dedicated Settings button in the chat header top-right area.
   - Use a clean icon-button style with subtle hover/focus motion and clear active/open feedback.

2. **Settings panel/modal structure**
   - Introduce a polished Settings surface (popover or dialog based on existing component fit).
   - Include concise sections for room controls, notifications, and appearance.
   - Keep Leave action inside Settings as a clear destructive/exit option.

3. **Move theme controls into Settings**
   - Remove inline theme pills from the header.
   - Place theme options inside Settings with improved spacing, readability, and active-state clarity.
   - Preserve current theme update logic and persistence exactly as-is.

4. **Premium minimal visual refinement**
   - Tighten typography hierarchy, spacing rhythm, and surface contrast.
   - Refine glass/surface/shadow styles to feel modern and smooth while remaining lightweight.
   - Keep motion subtle (micro-interactions only) and consistent across header, settings, and composer.

5. **Responsive polish**
   - Ensure Settings interaction and layout remain clean on mobile and desktop.
   - Maintain stable chat layout and no keyboard-related jump regressions.

## Files to update
- `src/pages/Index.tsx`
  - Add Settings trigger and panel markup.
  - Relocate theme controls into Settings.
  - Apply premium/minimal class refinements for updated layout.
- `src/index.css`
  - Add/refine reusable utility classes for Settings surface, icon button, section rows, and subtle transitions.

## Technical details
- No backend or database changes.
- No changes to message sending, typing, read tracking, realtime subscriptions, or keyboard keep-open behavior.
- Keep semantic token-based styling (`hsl(var(--...))`) and avoid hardcoded color utilities in components.
- Reuse existing UI primitives already in the project (Button, Card, Popover/Dialog, Separator).
