FLATPACK v3 — make interaction foolproof (owner tried it by hand and could not attach a leg: grab/drag was unclear).

1. Tap-to-place: pinching (preview: clicking) the correct lettered part makes it lift and fly smoothly along the arrow into its ghost slot, then snap with the click sound and pop. No dragging required. Keep drag-and-drop working as an alternative, and keep Done working. One pinch = one step (keep the Done/cooldown guarantees; also guard against a tap on the part and Done in the same moment advancing twice).
2. Pinching a wrong part: it lifts slightly and settles back + the existing hint "That's C. Grab B." (no advance).
3. First-time hint: on the first step of a session show a tiny line near the highlighted part: "Pinch the part" (light text, fades after the first successful placement). Nothing else new on screen.
4. Make the correct part's tap target generous (the whole part, plus its letter tag), with a clear hover highlight.
5. LEAF: add scenarios for tap-to-place (single pinch on the correct part advances exactly one step and the part ends at the ghost pose), wrong-part tap (no advance, hint), and first-time hint visible then hidden. Keep all 14 existing scenarios passing; never weaken checks.
6. Verify by hand in Interactive Preview with plain mouse clicks the way a person would: click part B → it flies in. Re-capture media/04-table-step.png and media/05-mistake.png if they changed; add media/10-pinch-hint.png.
7. Save. No git, no publishing. Report: what changed, LEAF results per scenario.
