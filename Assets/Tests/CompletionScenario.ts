// Done criterion 5: after step 7 the assembled table and a completion card with total time show.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class CompletionScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()
    await sleep(1200) // let the clock run so total time is non-trivial
    for (let i = 0; i < 7; i++) await it.pressDone()

    const s = c.getState()
    expect(s.complete).toBe(true)
    expect(s.completionVisible).toBe(true)
    expect(s.completionText).toBe("Table assembled")
    expect(/^Total time \d\d:\d\d$/.test(s.totalTimeText)).toBe(true)
    expect(s.totalTimeText === "Total time 00:00").toBe(false)
    // Ghost, arrow and tray hide; the assembled table (all 7 parts) stays.
    expect(s.ghostVisible).toBe(false)
    expect(s.arrowVisible).toBe(false)
    expect(s.trayVisible).toBe(false)
    expect(s.placedParts.length).toBe(7)
    expect(findSceneObjectByName("FP_Build").isEnabledInHierarchy).toBe(true)
    print(`[FLATPACK-LEAF] completion: ${s.totalTimeText}`)
  }
}
