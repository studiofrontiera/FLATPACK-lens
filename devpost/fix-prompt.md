Fix pass before re-recording the demo (bugs found in the demo run):

1. Done button double-fire: hover-then-pinch on Done advanced TWO steps. Find the cause (e.g. both onTriggerStart and onTriggerEnd / onHoverEnter wired, or two listeners) and make one pinch = exactly one step. Add a short cooldown guard (~400 ms) as well. Add or extend a LEAF scenario that hovers then pinches Done and asserts exactly one step advance.
2. Tray occlusion: from the default eye position the shelf covers the tabletop's centre, so the tabletop can't be grabbed; also the back leg is hidden behind the front leg. Re-arrange the tray so every part that is still in the tray has a clearly visible, grabbable centre from the default eye position (e.g. tabletop and shelf side by side or stepped, legs spaced apart), still keeping tray + table inside the SPECS FOV check.
3. Re-run all LEAF scenarios until all pass (including the new hover+Done one and the FOV check).
4. Re-capture the five screenshots in media/ (same names), from the user's eye position.
5. Save the project. No git, no publishing.

Report: root cause of the double fire, what changed, LEAF results per scenario.
