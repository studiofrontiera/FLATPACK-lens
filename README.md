# FLATPACK

A hands-free flat-pack furniture assembly guide for SPECS, Snap's AR glasses. Entry for Devpost "Learn AR with SPECS", Round 2.

> Status: work in progress. The design brief is drafted (`devpost/design-brief.md`); the Lens Studio build has not started yet.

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

## What we learned
_To be filled in after the build._

## Run it
Open the project in Lens Studio 5.25+, choose Interactive Preview, click to pinch, WASD/Q/E to move.

## License
MIT for the original code in this repository (see `LICENSE`). Snap templates, packages and assets keep their own licenses.
