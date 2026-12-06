# FLATPACK

Scan the box. Build it right, hands-free. A flat-pack furniture assembly guide for SPECS, Snap’s AR glasses. Entry for Devpost “Learn AR with SPECS”, Round 2.

> Status: working in Lens Studio 5.25.1 Interactive Preview. All 21 LEAF scenarios pass.
>
> Demo video: https://youtu.be/2CtUqWpEa3Y

![FLATPACK](media/devpost-cover-1500x1000.png)

## What it does
1. **Scan the box.** Look at the code on the flat-pack box (in the preview, pinch the box label as a stand-in for scanning).
2. **Product card.** The whole product on one card: a slowly turning 3D preview, name, real dimensions (W×D×H cm), material, weight, assembly time, number of people, and the tools needed (“Allen key 4 mm · included”).
3. **What’s in the box.** Every part lies on the floor with a letter and quantity (“B ×4”, “D ×4”), screws and dowels included. The build spot is in the centre; parts are grouped on the left and right in the order you use them.
4. **Step by step.** “Step 2/7 · Screw leg B into a corner”. A glowing ghost shows exactly where the part goes, a short arrow leads from its group, pre-drilled holes line up with it, and steps that need a tool show it with one short tip (“By hand. Don’t fully tighten yet”). One pinch on the right part and it flies into place with a click.
5. **Mistakes caught early.** Pinch the wrong part and a hint names the right letter (“That’s C. Grab B.”); the step does not advance.
6. **Done.** The finished piece stands upright in the centre and slowly turns, with the build time. “Build another” goes back to the chooser.

Three products, real scale: side table 45×45×50 cm, stool Ø34×45 cm, bookshelf 60×25×90 cm.

## Who it’s for
Anyone who buys flat-pack furniture, from a grandparent to a teenager, and the retailers who sell it. Paper manuals make people turn tiny 2D drawings into 3D with their hands full; misread steps lead to damaged parts, support calls and returns. FLATPACK puts each instruction on the work itself, at real size.

## How it was built
- **plan-lens** (Devpost Learn skill pack) produced the design brief in `devpost/`.
- **CLAD** (Snap’s `ls-clad` plugin for Claude Code) built and iterated the Lens in Lens Studio through the **Lens Studio MCP**, from the SPECS Base Template (Spectacles Interaction Kit, UI Kit). The prompts for each pass are in `devpost/*-prompt.md`.
- Parts are procedural geometry at real scale; sounds were generated locally.
- **LEAF** scenarios turn the done criteria into re-checkable tests.

## Tests (LEAF, in preview) — 21 / 21 pass
| Scenario | Checks | Result |
|---|---|---|
| flatpack-scan-stand-in | Pinching the box label opens that product | pass |
| flatpack-product-card | Card shows name, W×D×H, material, weight, time, people, tools (all 3 products) | pass |
| flatpack-inventory-letters | Every part has a unique letter and the right quantity | pass |
| flatpack-surface-placement | Build spot centred; parts in symmetric side groups, none in front of or behind it | pass |
| flatpack-tray-parts-visible | Every remaining part is visible and pickable from the eye | pass |
| flatpack-step-fov | At every step of every product, build spot, ghost, arrow and parts are inside the SPECS display | pass |
| flatpack-ghost-at-target | Ghost sits at the exact target pose for every step | pass |
| flatpack-holes-line-up | Pre-drilled holes line up with where the part goes (±1 cm) | pass |
| flatpack-step-tools | Steps that need a tool name it (e.g. Allen key 4 mm) | pass |
| flatpack-tap-to-place | One pinch on the right part flies it into place and advances exactly one step | pass |
| flatpack-step-advance-correct-part | Dropping the right part on its ghost advances | pass |
| flatpack-step-advance-done | Done advances one step | pass |
| flatpack-done-hover-then-pinch | Hover then pinch on Done = exactly one step (no double fire) | pass |
| flatpack-wrong-part-tap | Pinching a wrong part does not advance and shows a hint | pass |
| flatpack-wrong-part-mistake | Hint names the right letter; the right part flashes | pass |
| flatpack-pinch-hint | First-time "Pinch the part" hint shows, then hides | pass |
| flatpack-table-full-build | Side table, all 7 steps, end to end | pass |
| flatpack-stool-full-build | Stool, all steps, end to end | pass |
| flatpack-shelf-full-build | Bookshelf, all steps, end to end | pass |
| flatpack-completion-total-time | Completion card with product name and time | pass |
| flatpack-build-another | "Build another" returns to the product chooser | pass |

Not covered by tests: whether sounds actually play, comfort over a full assembly, and real hand tracking with real parts.

## Screenshots
See `media/`: splash and box, product card, inventory, steps for each product, mistake hint, completions.

## Known limitations
- Scanning is a stand-in in the preview (pinch the box label); a real build would read the code on the box with the camera.
- The work spot sits on a fixed virtual floor plane (no surface detection in the preview).
- From a 1.6 m eye height, the SPECS display meets the floor about 1.5 m ahead, so the build spot is placed 1.7–2 m away to keep every step inside the view.
- Parts are virtual; on device the next step would be recognising the real parts.

## What we learned
- Design decisions mattered more than code. The agent built what the brief said, so where each thing lives, when it shows and how big it is had to be decided in centimetres first.
- SPECS’ narrow field of view shapes everything: the layout (build spot in the centre, parts at the sides, short arrows) came from field-of-view numbers, and a LEAF check now guards it at every step.
- Accessibility is mostly subtraction: one product card, letters instead of part numbers, one pinch per step, few words.
- LEAF tests made it safe to iterate quickly with an agent: every change was re-checked against the same criteria.

## Run it
Open the project in Lens Studio 5.25+, choose Interactive Preview, click to pinch, WASD/Q/E to move.

## Disclosure
Planned and built with an AI coding agent (Claude Code with Snap’s CLAD plugin). The author directed the concept and design decisions and reviewed every pass. Lens Studio templates, Spectacles Interaction Kit and UI Kit are Snap’s assets, used under their own terms.

## License
MIT for the original code in this repository (see `LICENSE`). Snap templates, packages and assets keep their own licenses.
