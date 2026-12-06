// Completion "Build another" returns to the chooser (box back, nothing left from the last build)
// and the next product starts cleanly at step 1.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class BuildAnotherScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.begin("table")
    await it.finishWithDone()
    expect(c.getState().completionVisible).toBe(true)

    await it.buildAnother()
    const s = c.getState()
    expect(s.phase).toBe("chooser")
    expect(s.chooserVisible).toBe(true)
    expect(s.completionVisible).toBe(false)
    expect(s.boxVisible).toBe(true)
    expect(s.trayVisible).toBe(false)
    expect(s.ghostVisible).toBe(false)
    expect(s.arrowVisible).toBe(false)
    expect(s.placedParts.length).toBe(0)
    for (const p of ["table", "stool", "shelf"]) {
      expect(findSceneObjectByName(`FP_Choose_${p}`).isEnabledInHierarchy).toBe(true)
    }

    await it.choose("stool")
    await it.start()
    const s2 = c.getState()
    print(`[FLATPACK-LEAF] build another -> ${s2.productTitle}: ${s2.counterText} "${s2.instructionText}"`)
    expect(s2.product).toBe("stool")
    expect(s2.step).toBe(0)
    expect(s2.counterText).toBe(`Step 1/${s2.totalSteps}`)
    expect(s2.placedParts.length).toBe(0)
    expect(s2.ghostVisible).toBe(true)
  }
}
