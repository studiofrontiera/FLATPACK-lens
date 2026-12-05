---
status: draft
---

# Design brief: FLATPACK

<!-- Filled in by plan-lens from the learner's concept. Values the learner didn't choose are marked (default). -->

## The one spatial moment
I'm kneeling at my floor with a half-built side table and an Allen key in one hand and a leg in the other. Right on my work surface, a translucent glowing "ghost" of the next part pulses at exactly the spot and angle where it goes, with an arrow from the parts tray to that spot, so I just match the real part to the ghost.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free.
- Why it's better than the phone or laptop version: a paper manual or phone video makes you put parts down, look away, and translate a 2D drawing into 3D. Here the instruction sits on the work itself at real size and the correct pose, and your hands never leave the parts. Errors from misread diagrams cause returns; a ghost at the target removes the translation step.

## Product or overlay
- Type: overlay in the real version (guides real parts); in this version the virtual table parts are the product.
- What the real version would sense: the real table parts and which one the user picks up.
- Stand-in for the preview: virtual parts in a floating parts tray. The user grabs the virtual part (SIK grab) and drops it on its ghost; grabbing the wrong part triggers the mistake hint. A pinchable "Done" button also advances each step for users holding a real part.

## Where things live
- Where the user is looking during the main task: down at the work surface, about 60–80 cm in front of them and below eye level.
- Work surface: a flat translucent mat, 80 × 60 cm, placed where the user pinches, on the floor plane or ~45 cm high (default 0 cm, floor) and ~70 cm in front of the user.
- Parts tray: floats at the left edge of the work surface, ~35 cm left of the mat center, slightly raised (~15 cm above the mat), tilted toward the user (default 30°).
- Table parts (real scale): top 40 × 40 × 2 cm; 4 legs 4 × 4 × 45 cm; shelf 34 × 34 × 1.5 cm; 4 bolts ~1 × 6 cm. Light wood color (default), so they show on an additive display.
- Ghost: same shape as the next part, translucent cyan glow, pulsing (default 1.2 s period), at its exact target pose on the build.
- Arrow: thin curved arrow from the part's slot in the tray to the ghost.
- Instruction card: small card (default 24 × 8 cm) just above and behind the build, max 8 words, step counter "Step 3/7" on it, facing the user.
- Done button: large (default 8 cm) round pinch button on the right side of the instruction card.

## Hands and input
- Place the work surface: pinch on the floor/surface preview to place it (SIK pinch / surface placement).
- Do a step: grab the highlighted part from the tray and drop it on the ghost (SIK grab), or pinch "Done".
- Targets are big and highlight when aimed at.
- Voice: none in this version. ("Say nothing" = no voice needed; the Done button covers it.)

## When things show
- Placement reticle: shows at start, hides once the surface is placed.
- Tray and work surface: show after placement, stay for the whole session.
- Ghost + arrow: show only for the current step; hide the moment the step completes, then the next ghost fades in.
- Instruction card: shows per step; updates text and counter on advance.
- Mistake hint: shows when the wrong part is grabbed ("That's a leg. Grab the bolt." default wording), for ~2 s, with a soft error tone, and the correct tray part flashes.
- Completion: after step 7 the ghost, arrow and tray hide; the assembled table stays; a calm card shows "Table assembled" and total time (mm:ss).
- If something needs attention out of view: spatial "click" sound at the target when a part snaps in; the arrow points from tray to target.

## Steps (7)
1. Place the top upside down on the mat. ("Lay the tabletop face down")
2. Leg 1 into corner 1. ("Screw first leg into corner")
3. Leg 2. ("Second leg, next corner")
4. Leg 3. ("Third leg, opposite corner")
5. Leg 4. ("Last leg in the final corner")
6. Shelf onto the leg brackets. ("Slide shelf onto the leg brackets")
7. Bolts x4 through the shelf into the legs. ("Fix shelf with four bolts")

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinching places the work surface in front of me; the tray appears at its left.
2. Each step shows a pulsing ghost at the part's target pose, an arrow from the tray, and a card with ≤ 8 words and "Step N/7".
3. Pinching Done (or dropping the right part on its ghost) advances to the next step and plays a click at the target.
4. Grabbing the wrong part shows a mistake hint and does not advance.
5. After step 7 the assembled table and a completion card with total time are shown.

## Out of scope
- Recognizing real furniture parts, any furniture other than this side table, multiple languages, voice control, saving progress between sessions.

## Risks and open questions
- Real part recognition is faked by virtual parts; only real glasses could prove hand-tracking feel with real parts in hand ("feel unproven").
- Floor-level work means looking down a lot; comfort over a 10-minute assembly is unproven.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
