# Devpost submission draft: FLATPACK

> Draft. Not submitted. Review and edit before pasting into Devpost.

## Title
FLATPACK

## Tagline (≤ 200 chars)
Scan the box, see the whole product, and build it step by step: every part lettered on the floor, a glowing ghost shows where it goes. Flat-pack assembly anyone can do, on SPECS.

## Inspiration
Flat-pack furniture comes with a paper manual: tiny 2D drawings you have to turn into 3D in your head, with your hands full of parts. People skip steps, mount a leg the wrong way, strip a bolt, and the furniture goes back to the store. Glasses can put the instruction on the work itself, for anyone, from a grandparent to a teenager.

## What it does
- **Scan the box.** Look at the code on the box (in the preview, pinch the label as a stand-in).
- **The whole product on one card.** A turning 3D preview, name, real dimensions, material, weight, assembly time, number of people and the tools needed ("Allen key 4 mm · included").
- **What's in the box.** Every part, screws and dowels included, lies on the floor with a letter and quantity ("B ×4"). The build spot is in the centre; parts are grouped left and right in the order you use them.
- **Step by step.** "Step 2/7 · Screw leg B into a corner." A glowing ghost shows exactly where the part goes, a short arrow leads from its group, pre-drilled holes line up, and tool steps show the tool plus one short tip. One pinch on the right part and it flies into place with a click.
- **Mistakes caught early.** Pinch the wrong part: "That's C. Grab B." The step does not advance.
- **Done.** The finished piece stands in the centre and slowly turns, with your build time. "Build another" goes back to the chooser.
- **Three products at real scale:** side table 45×45×50 cm, stool Ø34×45 cm, bookshelf 60×25×90 cm.

## Who it's for
Anyone who buys flat-pack furniture, and the retailers who sell it. Retailers lose money on returns and support calls caused by misread manuals; customers lose an afternoon. A retailer could ship one FLATPACK guide per product, opened by the code on the box.

## Why glasses
It draws in the world (each instruction sits on the build, at real size and pose) and leaves your body free (hands on the parts, eyes on the work). A phone video makes you stop, wipe your hands and look away.

## How we built it
- **Planned with plan-lens** (Devpost Learn skill pack): the design brief in `devpost/design-brief.md` fixed the spatial moment, placement in cm, input, timing and done criteria.
- **Built and iterated by an AI coding agent through CLAD** (Snap's `ls-clad` plugin for Claude Code) connected to Lens Studio 5.25 via the **Lens Studio MCP**, from the SPECS Base Template with Spectacles Interaction Kit and UI Kit. Each pass's prompt is in the repo.
- Procedural geometry at real scale; locally generated sounds.
- **Tested with LEAF: 21 scenarios, all passing** in Interactive Preview: scan stand-in, product card, inventory letters, layout, every-step field-of-view check, ghost at target, holes line up, tools per step, tap-to-place, wrong part, Done without double fire, full builds of all three products, completion, Build another.

## Challenges
- **Narrow field of view.** SPECS' display is small. We moved the build spot to the centre, the parts to the sides and shortened the arrows, then added a LEAF test that checks 1,187 points across every step of all three products stay inside the view.
- **Depth with a far-field pinch.** Dragging a part to an exact 3D spot is hard, so one pinch on the right part flies it into place.
- **Simple enough for anyone.** We kept removing things: letters instead of part numbers, ≤ 8 words per step, one pinch per step, one card for the whole product.

## What we learned
- The design decisions mattered more than the code. The agent built what the brief said, so the brief had to be specific, in centimetres.
- Field-of-view numbers changed the layout more than any visual tweak.
- Automated LEAF tests made fast iteration with an agent safe: every change was re-checked against the same criteria.

## What's next
- Real code scanning and real part recognition on device.
- Retailer-authored product files, so one Lens serves a whole catalog.
- Checks for the steps people get wrong most (orientation, which hole).

## Built with
Lens Studio 5.25, SPECS, Spectacles Interaction Kit, UI Kit, LEAF, CLAD (ls-clad), Lens Studio MCP, Claude Code, TypeScript.

## Disclosure
Planned with the Devpost Learn skill pack and built by an AI coding agent (Claude Code + CLAD). The author directed the concept and decisions and reviewed every pass. Uses Snap's templates and packages; original code is MIT-licensed.

## Links (to fill in)
- Video (YouTube, public): TODO
- Repo (GitHub): https://github.com/studiofrontiera/FLATPACK-lens
