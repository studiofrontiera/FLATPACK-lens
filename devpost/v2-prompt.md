FLATPACK v2 (owner feedback after watching the demo): clean room, focus on the assembly process, and furniture variety.

Guiding principle from the owner: as minimalist as possible — only what the person doing the assembly actually needs. Every visible element must earn its place: the next part's ghost, the arrow to the right part, a short instruction, the step counter, Done. Remove decoration, extra panels, labels and backgrounds that the assembler doesn't need. Hide everything that isn't relevant to the current step. Keep everything that already works and keep all existing LEAF tests passing.

1. Clean environment for recording: switch the Preview to the most empty/neutral preview environment available (no furniture), or hide/disable the preview room furniture if the editor allows it. If neither is possible, make sure the build area is placed on a clear patch of floor and report it. Tell me exactly which setting you used.
2. Reduce clutter:
   - Replace the solid/filled mat with a subtle thin cyan outline on the floor (corners or a thin rectangle, no fill).
   - Simplify the tray: minimal backing, no large plates; parts laid out clearly so each part still in the tray has a visible, grabbable centre from the eye position.
   - Keep ghosts, arrow, card and Done as they are (they are the product).
3. Start menu "Choose what to build" (UIKit, big buttons, shown after the mat is placed, before step 1) with 3 items that share the same step engine (data-driven step definitions: part list, target poses, card text ≤ 8 words):
   - Side table (existing 7 steps).
   - Stool: round or square seat + 3–4 legs (+ optional stretcher), 5–6 steps.
   - Small bookshelf: 2 side panels + 3 shelves (+ optional back), 5–6 steps.
   Real-scale dimensions in cm, light wood colors. Completion card shows the item name and total time, plus a "Build another" button back to the menu.
   Priority if time gets tight: stool first, then bookshelf. Never leave a half-working item in the menu.
4. LEAF: keep all current scenarios passing; add per item at least: select item from menu, ghost at target for every step, completion with time. Plus "Build another" returns to the menu.
5. Re-capture screenshots into media/: 01-placement.png, 02-menu.png, 03-table-step.png, 04-mistake.png, 05-table-complete.png, 06-stool-step.png, 07-shelf-step.png, 08-shelf-complete.png, from the user's eye position, in the clean environment.
6. Save the project. No git, no publishing.

Report: environment setting used, what changed, LEAF results per scenario, any item you had to drop.
