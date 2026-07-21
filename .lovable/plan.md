## Redesign Plan: Premium Notes + Workspace UI (Core logic unchanged)

1. **Preserve all existing behavior and states first**
   - Keep the current functional flows exactly as-is: hidden workspace access, room join/create (generated + custom code), leave-room reset, real-time messaging, typing/read status, media/voice, notes CRUD/templates, and theme customization persistence.
   - Limit this work to presentation, layout composition, spacing hierarchy, and interaction polish only.

2. **Rebuild the default Notes experience into a professional sidebar workspace**
   - Convert the Notes view into **Sidebar + Notes List + Editor** structure (your chosen layout), while keeping current note actions wired to existing handlers.
   - Add a premium app shell with tighter information architecture:
     - Left: workspace/sidebar navigation + quick actions
     - Middle: searchable note list with filters and fast switching
     - Right: focused editor/preview pane
   - Ensure the hidden workspace unlock entry remains subtle and non-obvious from first glance.

3. **Apply your selected visual system globally (Navy Trust + Libre/IBM Plex)**
   - Implement a consistent design token pass using semantic variables/classes (no hardcoded color utilities):
     - Palette basis: `#0f1b3d`, `#1e3a5f`, `#3b6fa0`, `#e8edf3`
     - Typography: **Libre Baskerville** for headings, **IBM Plex Sans** for body UI text
   - Refine radius, spacing, shadows, and elevation to achieve a clean enterprise-premium look across cards, inputs, panels, and controls.

4. **Upgrade chat surfaces to match the new premium system**
   - Keep chat functionality unchanged, but restyle the in-room UI to match the same design language:
     - cleaner top bar hierarchy
     - more disciplined bubble sizing/spacing
     - polished composer and action controls
     - consistent visual rhythm between notes and chat modes
   - Maintain current keyboard stability/read-visibility behavior while updating only visual presentation.

5. **Motion and micro-interaction polish**
   - Add subtle, professional transitions for panel changes, hover/focus states, and note/chat item appearance.
   - Keep animation restrained and fast for a modern, productivity-first feel.

6. **Responsive pass and validation**
   - Ensure the redesigned shell remains efficient on mobile (collapsed/compact sidebar behavior and touch-friendly controls).
   - Validate that no core workflows regress:
     - join/create/leave room
     - load recent messages + real-time send/receive
     - notes create/open/rename/delete/save/template
     - theme customization save/reuse

## Technical details
- **Primary files:** `src/pages/Index.tsx`, `src/index.css`, `tailwind.config.ts` (font family mapping if needed).
- **No backend/database changes required:** this is a UI/UX refactor only.
- **Implementation style:** semantic tokens + existing component primitives, preserving current state/data logic.