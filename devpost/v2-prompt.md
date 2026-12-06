FLATPACK v2 — owner-approved redesign. Full quality, not half. Keep the shared step engine, the Done fix and every existing LEAF guarantee. Judges watch the visuals, so it must look premium AND be so simple that a non-technical home user gets it at a glance.

GUIDING PRINCIPLE: as minimalist as possible — only what the person assembling needs. Every visible element must earn its place. Hide everything not relevant to the current moment.

FLOW
1. Clean, empty, neutral room: switch the Preview to the emptiest neutral environment available (no furniture), or hide the preview room furniture if the editor allows it; otherwise place the work area on a clear patch of floor. Report the exact setting used.
2. Splash/start card: "FLATPACK" + small "by FRONTIERA" logo (see BRAND), one line: "Point at the code on the box". Below it, a simulated flat-pack box (light cardboard, real-ish size, on the floor ~1 m ahead) with a printed QR-style label and the product name. Preview can't scan real codes, so the stand-in is: pinch the label = scanned (show a short scan sweep + soft chime). Make the stand-in obvious.
3. Product: the box label decides the product. Provide a simple "Choose what to build" fallback (3 big UIKit buttons with small part-count subtitles) reachable from the splash, so the demo can show all three: Side table (existing), Stool (seat + 3–4 legs, optional stretcher), Small bookshelf (2 side panels + 3 shelves, optional back). Each 5–7 steps, real scale in cm.
4. "What's in the box" inventory: when scanned/selected, every part animates out of the box and lays out neatly on the floor beside the work area, each with a clean LETTER tag (A, B, C…) and quantity ("B ×4"), hardware too (bolts/dowels as a small group with its letter). One line card: "Check your parts" + Start button. This replaces the old crowded tray: parts stay laid out with their letters during assembly; used parts leave the layout.
5. Work area: a subtle thin outline on the floor (corners or a thin rectangle, no fill) instead of the solid mat. Placement can be automatic at the box position or by pinch — keep whatever is simpler and robust.
6. Steps reference letters: e.g. "Attach leg B to top A" (≤ 8 words), "Step N/M". Ghost of the next part at its exact target pose with soft glow, arrow from the lettered part in the layout to the ghost, the matching letter tag gently pulses. Drop the right part on the ghost or pinch Done. Wrong part → short hint "That's C. Grab B." + correct tag flashes.
7. Completion: assembled piece, "Table assembled · 01:23" style card with the product name and a small FRONTIERA logo, "Build another" button back to the chooser.

VISUAL STYLE
- Premium minimal: light oak/birch wood with subtle grain or vertex tint, matte white accents, soft cyan ghost glow, clean sans-serif labels, smooth eased animations (part fly-in, snap pop, fades), nice soft lighting.
- Additive display: black = transparent, so no dark panels or black drop shadows; keep text light.
- No decorative clutter in the workspace.

BRAND (FRONTIERA)
- Logo texture already provided: Assets/Brand/frontiera-logo-glow.png (transparent, warm white "FRONTIER" + orange chevron "Λ" with glow). Use it on: the splash card ("FLATPACK by FRONTIERA"), the box label, and small on the completion card. Optionally a tasteful raised sign on a wall/backdrop plane far behind the work area (emissive/unlit plane + soft warm light spill; skip any black shadow plane because it is invisible on SPECS). Never cluttering the workspace.
- Do not use any other company's name or branding.

TESTS (LEAF) — keep all current scenarios passing (adapt only where the flow changed, never weaken), and add:
- scan stand-in: pinching the box label shows the inventory for that product;
- inventory letters: every part has a unique letter tag and correct quantity;
- per product (table, stool, bookshelf): ghost at target for every step, correct-part drop advances, completion with time;
- wrong-part hint names the right letter;
- "Build another" returns to the chooser; Done hover+pinch = exactly one step; tray/layout parts visible from eye.
Priority if time gets tight: table + stool fully done before bookshelf. Never leave a half-working product in the menu.

SCREENSHOTS into media/ from the user's eye position, clean environment:
01-splash-box.png, 02-scan.png, 03-inventory.png, 04-table-step.png, 05-mistake.png, 06-table-complete.png, 07-stool-step.png, 08-shelf-step.png, 09-shelf-complete.png. Delete the old 01–05 files that no longer apply.

Save the project. No git, no publishing. Report: environment setting, what changed, LEAF results per scenario, anything dropped.
