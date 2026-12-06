// v3: tapping (one pinch, no drag) a wrong part does not advance: the part hops and settles
// back on its slot, and the hint names the right letter. A tap on a wrong letter tag does too.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class WrongPartTapScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()

    const s0 = c.getState()
    expect(s0.ghostType).toBe("A")
    const slot = c.getPartWorldPosition("leg1")

    // Tap a leg (B) while the step asks for the tabletop (A).
    await it.tapPart("leg1", 200)
    const s1 = c.getState()
    print(`[FLATPACK-LEAF] wrong tap: "${s1.mistakeText}" step ${s0.step} -> ${s1.step}`)
    expect(s1.mistakeVisible).toBe(true)
    expect(s1.mistakeText).toBe("That's B. Grab A.")
    expect(s1.flashingPart).toBe("top")
    expect(s1.flashingTag).toBe("A")
    expect(s1.step).toBe(s0.step)
    expect(s1.clickCount).toBe(s0.clickCount)
    expect(s1.placedParts.length).toBe(s0.placedParts.length)

    // It settles back on its floor slot (the hop takes 0.45 s).
    await sleep(800)
    expect(1).toBeGreaterThan(c.getPartWorldPosition("leg1").distance(slot))
    expect(c.getState().step).toBe(s0.step)

    // The letter tag is part of the tap target too: tapping tag B also shows the hint, no advance.
    await sleep(2000)
    expect(c.getState().mistakeVisible).toBe(false)
    await it.tapTag("B", 200)
    const s2 = c.getState()
    expect(s2.mistakeVisible).toBe(true)
    expect(s2.mistakeText).toBe("That's B. Grab A.")
    expect(s2.step).toBe(s0.step)
    expect(s2.clickCount).toBe(s0.clickCount)
    await sleep(800)
    expect(1).toBeGreaterThan(c.getPartWorldPosition("leg1").distance(slot))

    // Tapping tag A (the right one) places the tabletop: exactly one step.
    await sleep(1600)
    await it.tapTag("A", 1300)
    const s3 = c.getState()
    expect(s3.step).toBe(s0.step + 1)
    expect(s3.clickCount).toBe(s0.clickCount + 1)
    expect(s3.placedParts.includes("top")).toBe(true)
  }
}
