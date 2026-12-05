// Done criterion 3 (Done path): pinching Done advances to the next step and plays a click at the target.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class StepAdvanceDoneScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()

    const s0 = c.getState()
    expect(s0.step).toBe(0)
    expect(s0.counterText).toBe("Step 1/7")

    await it.pressDone()
    const s1 = c.getState()
    expect(s1.step).toBe(s0.step + 1)
    expect(s1.counterText).toBe("Step 2/7")
    expect(s1.clickCount).toBe(s0.clickCount + 1)
    expect(s1.lastClickStep).toBe(0)
    expect(s1.placedParts.includes("top")).toBe(true)
    // The tabletop landed on its target pose and the click emitter sits at that target.
    const d = c.getPartWorldPosition("top").distance(c.getTargetWorldPosition(0))
    expect(1).toBeGreaterThan(d)

    await it.pressDone()
    const s2 = c.getState()
    expect(s2.step).toBe(2)
    expect(s2.clickCount).toBe(s0.clickCount + 2)
    expect(s2.counterText).toBe("Step 3/7")
    print(`[FLATPACK-LEAF] done-advance ok`)
  }
}
