# FLATPACK

A hands-free flat-pack furniture assembly guide for SPECS, Snap's AR glasses. Entry for Devpost "Learn AR with SPECS", Round 2.

> Status: working in Lens Studio 5.25.1 Interactive Preview. All 6 LEAF scenarios pass.

## What it does
You place a virtual work surface with a pinch. A parts tray floats at its left. For each of 7 steps, a translucent glowing "ghost" of the next part pulses at its exact target pose on the build, with an arrow from the tray. A short card (max 8 words, "Step 3/7") says what to do. Pinch **Done**, or drop the right part on its ghost, and a spatial click plays at the target and the next step appears. Grab the wrong part and a hint tells you which one you need. After the last step you see the assembled side table, a calm completion message and your total time.

## Who it's for
Furniture retailers and their customers. Paper manuals make people translate 2D drawings into 3D while their hands are full; misread steps lead to errors, damaged parts and returns. FLATPACK puts each instruction on the work itself, at real size, and leaves both hands free.

## How it was built
- **plan-lens** (Devpost Learn skill pack, `challengepost/learn-specs`) produced the design brief in `devpost/`.
- **CLAD** (Snap's `ls-clad` plugin for Claude Code) built the Lens in Lens Studio through the **Lens Studio MCP**, starting from the SPECS Base Template (Spectacles Interaction Kit, UI Kit).
- **LEAF** test scenarios cover the done criteria: surface placement, step advance, ghost at target, mistake hint, completion.

## Disclosure
This project was planned and built with an AI coding agent (Claude Code with Snap's CLAD plugin). The author directed the concept and design decisions and reviewed the result. Lens Studio templates, Spectacles Interaction Kit and UI Kit are Snap's pre-existing assets, used under their own terms.

## Tests (LEAF, in preview)
| Scenario | Result |
|---|---|
| flatpack-surface-placement | pass |
| flatpack-step-advance-done | pass |
| flatpack-step-advance-correct-part | pass |
| flatpack-ghost-at-target | pass |
| flatpack-wrong-part-mistake | pass |
| flatpack-completion-total-time | pass |

Not covered by tests: whether the click and error sounds actually play, the arrow's start and end points (checked in screenshots), and hand reach ("feel unproven").

## Screenshots
See `media/`: placement, step 1, step 4 ghost + arrow, mistake hint, completion.

## Known limitations
- The mat is placed on a fixed virtual floor plane (no real surface detection in the preview).
- At real scale the tray and the build are wider than one SPECS view, so you turn your head between them.
- Parts snap when they line up with the ghost from the user's view (within 15 cm), because far-field pinch can't control depth precisely.
- Step 7 grabs the four bolts as one pack.

## What we learned
- The design decisions mattered more than the code. The agent built what the brief described, so where each thing lives, when it shows and how big the targets are had to be decided first, in centimetres.
- Real scale is unforgiving. SPECS' narrow field of view (~32° wide) forced the parts tray close to the build; the brief's small instruction card was unreadable at 1 m and had to grow.
- Far-field pinch can't control depth well, so "drop the part on its ghost" works by lining it up from the user's eye rather than exact 3D contact.
- LEAF tests turned the done criteria into something re-checkable after every change, which made iterating with an agent safe.
- What's still unproven without glasses: comfort over a 10-minute assembly, real hand tracking with real parts, and real part recognition.

## Run it
Open the project in Lens Studio 5.25+, choose Interactive Preview, click to pinch, WASD/Q/E to move.

## License
MIT for the original code in this repository (see `LICENSE`). Snap templates, packages and assets keep their own licenses.
