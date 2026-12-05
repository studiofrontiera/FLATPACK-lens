Make FLATPACK for SPECS.

Read devpost/design-brief.md and build it for SPECS. Follow the brief closely. Get the basic flow working first, then add detail. Write and run LEAF tests for each done criterion, and tell me which pass.

Constraints for this run:
- Build in the Lens Studio project that is open now (this folder). Start from the existing SPECS Base Template scene (InteractionKit, UIKit already installed).
- Simple procedural/primitive geometry for the table parts is fine and preferred (fast, reliable): a top, 4 legs, a shelf, 4 bolts at real scale in cm.
- It must run in Lens Studio Interactive Preview. Save the project when done.
- LEAF scenarios at minimum: surface placement, step advance (Done button and correct part), ghost at target pose, wrong-part mistake hint, completion with total time. Run them in preview until they pass; report pass/fail per scenario.
- After tests pass, capture preview screenshots (CaptureRuntimeViewTool or CapturePanelScreenshotTool) at: start/placement, step 1, a middle step with ghost + arrow, mistake hint, completion. Save PNGs to media/ in this folder (media/01-placement.png, 02-step1.png, 03-step4-ghost.png, 04-mistake.png, 05-complete.png).
- Do not publish or submit the Lens, do not run git commands, do not use any network service other than what CLAD needs inside Lens Studio.
- End with a short report: what works, LEAF results per scenario, which done criteria have no test, known issues.
