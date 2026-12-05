Polish pass for FLATPACK (the owner reviewed the build and approved it; now polish):

1. Layout: move the parts tray closer to the build so the tray and the table under assembly fit together inside one SPECS field of view (~32° wide x 37° tall) from the user's standing position. Keep real scale for parts; you may make the tray more compact (e.g. parts closer together, tray just left of the mat edge, angled toward the user). Keep card + Done readable.
2. Remove debug logging (grab/release/snap prints) from FlatpackController.ts; keep only real error logs.
3. Check whether the large dark/black rectangular block visible behind the build in media/03-step4-ghost.png, 04-mistake.png and 05-complete.png is our geometry (e.g. a card backplate, tray backing, occluder, or a UIKit panel) or part of the preview room. If it is ours, remove or fix it. Report which.
4. Visual polish within reason: smooth ghost fade in/out between steps, subtle pop when a part snaps, consistent light colors (additive display). Do not add new features.
5. Re-run all 6 LEAF scenarios until all pass. Update/adjust tests only if layout changes require it, never weaken what they check.
6. Re-capture the five screenshots into media/ (same file names), taken from the user's standing viewpoint where possible.
7. Save the project. No git, no publishing.

End with a short report: what changed, dark block verdict, LEAF results per scenario.
