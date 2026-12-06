// Framing (all three products, from the eye pose the scenario runs at): at every step the build
// spot (centred left-right), the current ghost, the arrow, the part to pick and every part still on
// the floor (in groups left and right of the build spot) are inside
// the SPECS display (~32° × 37°), and the parts stay below the step card at the top of the view.
// At completion the whole finished piece is in view and below the completion card.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

const HALF_W = 16        // display half width (deg)
const HALF_H = 18.5      // display half height (deg)
const CARD_BOTTOM = 12.3 // the step / completion card rides 15.5° above the view centre, ~6.3° tall

@component
export class StepFovScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    const bad: string[] = []
    let checks = 0
    const inView = (what: string, pts: vec3[], maxUp: number) => {
      for (const q of pts) {
        const a = c.getEyeAngles(q)
        checks++
        if (Math.abs(a.x) > HALF_W || a.y < -HALF_H || a.y > maxUp) {
          bad.push(`${what} at (${a.x.toFixed(1)}°, ${a.y.toFixed(1)}°)`)
          return
        }
      }
    }

    for (const id of ["table", "stool", "shelf"]) {
      if (id === "table") await it.begin("table")
      else {
        await it.buildAnother()
        await it.begin(id)
      }
      const total = c.getState().totalSteps
      for (let step = 0; step < total; step++) {
        await sleep(400) // arrow / ghost of the new step built
        const s = c.getState()
        expect(s.step).toBe(step)
        const tag = `${id} step ${step + 1}`
        inView(`${tag} build spot`, [c.getBuildWorldPoint(vec3.zero())], HALF_H)
        // ...and exactly centred left-right in the view.
        const spot = c.getEyeAngles(c.getBuildWorldPoint(vec3.zero()))
        if (Math.abs(spot.x) > 1.5) bad.push(`${tag} build spot off-centre (${spot.x.toFixed(1)}°)`)
        inView(`${tag} ghost`, c.getGhostCorners(step), HALF_H)
        inView(`${tag} arrow`, c.getArrowCorners(), HALF_H)
        const active = c.getActivePartName()
        expect(active.length).toBeGreaterThan(0)
        inView(`${tag} active part ${active}`, c.getPartCorners(active), CARD_BOTTOM)
        for (const name of c.getPartNames()) {
          if (s.placedParts.includes(name)) continue
          inView(`${tag} part ${name}`, c.getPartCorners(name), CARD_BOTTOM)
        }
        await it.pressDone()
      }
      await sleep(2600) // move forward / turn over, then the completion card
      expect(c.getState().phase).toBe("complete")
      expect(c.getState().completionVisible).toBe(true)
      inView(`${id} finished piece`, c.getBuiltCorners(), CARD_BOTTOM)
    }
    print(`[FLATPACK-LEAF] framing: ${checks} points checked, ${bad.length} outside: ${bad.join("; ")}`)
    expect(checks).toBeGreaterThan(500)
    expect(bad.length).toBe(0)
  }
}
