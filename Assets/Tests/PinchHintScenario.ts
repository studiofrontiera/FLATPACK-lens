// v3 first-time hint: "Pinch the part" shows on step 1 near the highlighted part, fades after
// the first successful placement, and does not come back later in the session.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class PinchHintScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    // Not shown before building starts.
    expect(c.getState().pinchHintVisible).toBe(false)
    await it.placeSurface()
    await sleep(700) // 0.5 s fade-in
    const s1 = c.getState()
    print(`[FLATPACK-LEAF] pinch hint: visible=${s1.pinchHintVisible} text="${s1.pinchHintText}"`)
    expect(s1.pinchHintVisible).toBe(true)
    expect(s1.pinchHintText).toBe("Pinch the part")
    // It sits near the highlighted part's letter tag (A), within ~12 cm.
    const hintPos = findSceneObjectByName("FP_PinchHint").getTransform().getWorldPosition()
    const tagPos = findSceneObjectByName("FP_Tag_A").getTransform().getWorldPosition()
    print(`[FLATPACK-LEAF] hint-to-tag distance ${hintPos.distance(tagPos).toFixed(1)} cm`)
    expect(12).toBeGreaterThan(hintPos.distance(tagPos))

    // A wrong tap is not a placement: the hint stays.
    await it.tapPart("leg1", 900)
    expect(c.getState().pinchHintVisible).toBe(true)

    // First successful placement -> it fades out and is gone.
    await sleep(1500)
    await it.tapPart("top", 1300)
    expect(c.getState().step).toBe(1)
    const s2 = c.getState()
    expect(s2.pinchHintVisible).toBe(false)
    expect(findSceneObjectByName("FP_PinchHint").isEnabledInHierarchy).toBe(false)

    // It does not reappear on later steps, nor after "Build another".
    await it.tapPart(it.partFor("B"), 1300)
    expect(c.getState().pinchHintVisible).toBe(false)
    await it.finishWithDone()
    await it.buildAnother()
    await it.begin("stool")
    await sleep(700)
    expect(c.getState().pinchHintVisible).toBe(false)
  }
}
