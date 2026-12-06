// Done criterion 4: grabbing the wrong part shows a mistake hint and does not advance.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class WrongPartScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()

    const s0 = c.getState()
    expect(s0.ghostType).toBe("A")
    const slot = c.getPartWorldPosition("leg1")

    // Grab a leg while the step asks for the tabletop (real InteractionKit grab + small move).
    await it.dragPart("leg1", new vec3(0, 0.4, 0.3), 500)
    const s1 = c.getState()
    print(`[FLATPACK-LEAF] mistake text: "${s1.mistakeText}" flashing=${s1.flashingPart}/${s1.flashingTag}`)
    expect(s1.mistakeVisible).toBe(true)
    // The hint names the right part by its letter, and that part and its tag flash.
    expect(s1.mistakeText).toBe("That's B. Grab A.")
    expect(s1.flashingPart).toBe("top")
    expect(s1.flashingTag).toBe("A")
    expect(s1.step).toBe(s0.step)
    expect(s1.clickCount).toBe(s0.clickCount)
    expect(s1.placedParts.length).toBe(s0.placedParts.length)

    // The wrong part goes back to its floor slot and the hint clears after ~2 s.
    await sleep(2300)
    const s2 = c.getState()
    expect(s2.mistakeVisible).toBe(false)
    expect(s2.step).toBe(s0.step)
    expect(1).toBeGreaterThan(c.getPartWorldPosition("leg1").distance(slot))
  }
}
