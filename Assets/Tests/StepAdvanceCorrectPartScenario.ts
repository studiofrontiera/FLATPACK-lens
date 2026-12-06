// Done criterion 3 (part path): dropping the right part on its ghost advances the step + click.
// Uses a real InteractionKit drag of the layout part (leg B) toward the ghost.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class StepAdvanceCorrectPartScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()
    await it.pressDone() // step 1 (tabletop) via Done; step 2 expects a leg

    const s0 = c.getState()
    expect(s0.ghostType).toBe("B")
    const from = c.getPartWorldPosition("leg1")
    const to = c.getGhostWorldPosition()
    await it.dragPartTo("leg1", () => c.getGhostWorldPosition(), 3000)
    await sleep(500)

    const s1 = c.getState()
    print(`[FLATPACK-LEAF] correct-part: step ${s0.step} -> ${s1.step}, leg1 at ${c.getPartWorldPosition("leg1").toString()} ghost ${to.toString()}`)
    expect(s1.step).toBe(s0.step + 1)
    expect(s1.clickCount).toBe(s0.clickCount + 1)
    expect(s1.placedParts.includes("leg1")).toBe(true)
    expect(s1.mistakeVisible).toBe(false)
    const d = c.getPartWorldPosition("leg1").distance(c.getTargetWorldPosition(1))
    expect(1).toBeGreaterThan(d)
  }
}
