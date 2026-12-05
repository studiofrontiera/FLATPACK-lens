// Done criterion 2: each step shows a pulsing ghost at the target pose, an arrow from the tray,
// and a card with <= 8 words and "Step N/7".
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class GhostAtTargetScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()
    const total = c.getState().totalSteps
    expect(total).toBe(7)

    for (let i = 0; i < total; i++) {
      await sleep(250)
      const s = c.getState()
      expect(s.step).toBe(i)
      expect(s.ghostVisible).toBe(true)
      expect(s.arrowVisible).toBe(true)
      expect(s.counterText).toBe(`Step ${i + 1}/7`)
      expect(s.instructionWords).toBeGreaterThan(0)
      expect(9).toBeGreaterThan(s.instructionWords)
      // Ghost centre sits on the part's target pose.
      const d = c.getGhostWorldPosition().distance(c.getTargetWorldPosition(i))
      expect(0.5).toBeGreaterThan(d)
      // Pulsing: the ghost scale changes over ~a quarter period.
      const a = c.getState().ghostPulseScale
      await sleep(350)
      const b = c.getState().ghostPulseScale
      expect(Math.abs(a - b)).toBeGreaterThan(0.001)
      print(`[FLATPACK-LEAF] ghost step ${i + 1}: ${s.ghostType} "${s.instructionText}" d=${d.toFixed(3)}`)
      await it.pressDone()
    }
  }
}
