// v3 tap-to-place: one pinch on the right part (no drag) flies it into its ghost slot and
// advances exactly one step. A tap and a Done press in the same moment still advance once.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

function angleDeg(a: quat, b: quat): number {
  const d = Math.abs(a.dot(b))
  return (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI
}

@component
export class TapToPlaceScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()

    // Hover highlight: aiming at the part lights it up; aiming at its letter tag lights the part too.
    await it.hoverDuring("FP_Part_top", 1000, () => {
      const h = c.getState()
      print(`[FLATPACK-LEAF] hover part: hovered=${h.hoveredParts.join(",")} highlight=${h.hoverHighlight.toFixed(2)}`)
      expect(h.hoveredParts.includes("top")).toBe(true)
      expect(h.hoverHighlight).toBeGreaterThan(0.9)
    })
    await sleep(500)
    expect(0.05).toBeGreaterThan(c.getState().hoverHighlight)
    await it.hoverDuring("FP_Tag_B", 1000, () => {
      const h = c.getState()
      print(`[FLATPACK-LEAF] hover tag B: hovered=${h.hoveredParts.join(",")}`)
      expect(h.hoveredParts.includes("leg1")).toBe(true)
      expect(h.hoverHighlight).toBeGreaterThan(0.9)
    })
    await sleep(500)
    expect(c.getState().hoveredParts.length).toBe(0)

    // Step 1 (A, tabletop): a single real pinch on the part.
    const s0 = c.getState()
    expect(s0.step).toBe(0)
    expect(s0.ghostType).toBe("A")
    await it.tapPart("top", 1300)
    const s1 = c.getState()
    const dTop = c.getPartWorldPosition("top").distance(c.getTargetWorldPosition(0))
    const aTop = angleDeg(c.getPartWorldRotation("top"), c.getTargetWorldRotation(0))
    print(`[FLATPACK-LEAF] tap top: step ${s0.step} -> ${s1.step}, clicks ${s0.clickCount} -> ${s1.clickCount}, d=${dTop.toFixed(2)} cm, angle=${aTop.toFixed(2)} deg`)
    expect(s1.step).toBe(s0.step + 1)
    expect(s1.clickCount).toBe(s0.clickCount + 1)
    expect(s1.placedParts.includes("top")).toBe(true)
    expect(s1.mistakeVisible).toBe(false)
    expect(1).toBeGreaterThan(dTop)
    expect(2).toBeGreaterThan(aTop)

    // Step 2 (B, leg): tap via the real pinch on the leg -> exactly one more step.
    expect(s1.ghostType).toBe("B")
    await it.tapPart("leg1", 1300)
    const s2 = c.getState()
    const dLeg = c.getPartWorldPosition("leg1").distance(c.getTargetWorldPosition(1))
    const aLeg = angleDeg(c.getPartWorldRotation("leg1"), c.getTargetWorldRotation(1))
    print(`[FLATPACK-LEAF] tap leg1: step ${s1.step} -> ${s2.step}, d=${dLeg.toFixed(2)} cm, angle=${aLeg.toFixed(2)} deg`)
    expect(s2.step).toBe(s1.step + 1)
    expect(s2.clickCount).toBe(s1.clickCount + 1)
    expect(s2.placedParts.includes("leg1")).toBe(true)
    expect(1).toBeGreaterThan(dLeg)
    expect(2).toBeGreaterThan(aLeg)

    // Same moment: tap the next leg and pinch Done while it is still flying -> one advance only.
    const next = it.partFor("B")
    expect(c.simulateTap(next)).toBe(true)
    await it.pressDone() // lands inside the fly-in: must be ignored
    await sleep(600)
    const s3 = c.getState()
    print(`[FLATPACK-LEAF] tap+Done same moment: step ${s2.step} -> ${s3.step}, clicks ${s2.clickCount} -> ${s3.clickCount}`)
    expect(s3.step).toBe(s2.step + 1)
    expect(s3.clickCount).toBe(s2.clickCount + 1)
    expect(s3.placedParts.length).toBe(s2.placedParts.length + 1)
  }
}
