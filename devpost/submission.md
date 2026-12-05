# Devpost submission draft: FLATPACK

> Draft. Not submitted. Review and edit before pasting into Devpost.

## Title
FLATPACK

## Tagline (≤ 200 chars)
Hands-free flat-pack assembly on SPECS: a glowing ghost of the next part shows exactly where it goes, so you never put the parts down to read a manual.

## Inspiration
Flat-pack furniture comes with a paper manual: tiny 2D drawings you have to turn into 3D in your head, with both hands full of parts. People skip steps, mount a leg the wrong way round, strip a bolt, and the table goes back to the store. Glasses can put the instruction on the work itself.

## What it does
- **Place your work mat.** Pinch where you want to build; an 80 × 60 cm mat appears with a parts tray beside it.
- **Follow the ghost.** For each of 7 steps, a translucent cyan "ghost" of the next part pulses at its exact position and angle on the build, with an arrow from the right part in the tray.
- **Short, calm instructions.** A small card with at most 8 words and "Step N/7".
- **Hands stay busy.** Drop the right part on its ghost, or pinch Done, and it snaps in with a click at the target.
- **Mistakes caught early.** Grab the wrong part and a hint names the right one, the correct part flashes, and the step does not advance.
- **Finish.** The assembled side table stays in place with "Table assembled" and your total time.

## Who it's for
Furniture retailers and their customers. Retailers lose money on returns and support calls caused by misread manuals; customers lose an afternoon. FLATPACK is a guide a retailer could ship per product.

## Why glasses
It draws in the world (the instruction sits on the build, at real size and pose) and leaves your body free (hands on the parts, eyes on the work). A phone video makes you stop, wipe your hands and look away.

## How we built it
- **Planned with plan-lens** (Devpost Learn skill pack). The design brief in `devpost/design-brief.md` fixes the one spatial moment, placement in cm, input, timing and done criteria.
- **Built by an AI coding agent through CLAD** (Snap's `ls-clad` plugin for Claude Code) connected to Lens Studio 5.25 via the **Lens Studio MCP**, starting from the SPECS Base Template with Spectacles Interaction Kit and UI Kit.
- Parts are simple procedural geometry at real scale. Sounds were generated locally.
- **Tested with LEAF:** 6 scenarios (surface placement, advance with Done, advance with the correct part via real grab-and-drop, ghost at target for all 7 steps, wrong-part hint, completion with time), all passing in Interactive Preview.

## Challenges
- **Depth with a far-field pinch.** In the preview (and with ray input on glasses), you can't control a part's depth precisely, so parts snap when they line up with the ghost from the user's eye.
- **Narrow field of view.** At real scale a tray plus a table barely fits in SPECS' ~32° view; we pulled the tray in close to the build.
- **Readable text.** The brief's 24 × 8 cm card was unreadable at about 1 m, so it grew to 34 × 11 cm.

## What we learned
- The design decisions (where things live, when they show, how big targets are) mattered more than the code. The agent built what the brief said, so the brief had to be specific.
- Real scale is unforgiving: numbers from SPECS' field of view changed the layout more than any visual tweak.
- Automated LEAF tests made it safe to keep iterating: every layout change was re-checked against the same done criteria.

## What's next
- Real part recognition on device (pick up the real leg, not a virtual one).
- Retailer-authored step files, so one Lens serves a whole catalog.
- Per-step torque or orientation checks for the steps people get wrong most.

## Built with
Lens Studio 5.25, SPECS, Spectacles Interaction Kit, UI Kit, LEAF, CLAD (ls-clad), Lens Studio MCP, Claude Code, TypeScript.

## Disclosure
Planned with the Devpost Learn skill pack and built by an AI coding agent (Claude Code + CLAD). The author directed the concept and decisions. Uses Snap's templates and packages; original code is MIT-licensed.

## Links (to fill in)
- Video (YouTube, public): TODO
- Repo (GitHub): TODO
