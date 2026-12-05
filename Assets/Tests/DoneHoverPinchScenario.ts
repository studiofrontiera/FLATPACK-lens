// Done button: one pinch = exactly one step, even when the hand hovers the button first, and a
// rapid repeat press never advances twice. (Demo bug: hover-then-pinch advanced TWO steps,
// because the fingertip resting on the button completed a poke press before the pinch.)
import {TargetingMode} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class DoneHoverPinchScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.placeSurface()

    const btn = findInteractablesByName("FP_DoneButton", undefined, true)[0]
    if (!btn) throw new Error("FP_DoneButton interactable not found or not enabled")

    // A fingertip resting on Done (a poke press with no pinch) must not press it.
    const sp = c.getState()
    await it.trigger(btn, {targetingMode: TargetingMode.Poke})
    await sleep(1200)
    print(`[FLATPACK-LEAF] poke without pinch: step ${sp.step} -> ${c.getState().step}`)
    expect(c.getState().step).toBe(sp.step)
    expect(c.getState().clickCount).toBe(sp.clickCount)

    // Hover 1 s, then pinch: exactly one step, one click.
    const s0 = c.getState()
    await it.hover(btn, 1000)
    await sleep(600)
    expect(c.getState().step).toBe(s0.step)
    await it.trigger(btn)
    await sleep(1200)
    const s1 = c.getState()
    print(`[FLATPACK-LEAF] hover+pinch: step ${s0.step} -> ${s1.step}, clicks ${s0.clickCount} -> ${s1.clickCount}`)
    expect(s1.step).toBe(s0.step + 1)
    expect(s1.clickCount).toBe(s0.clickCount + 1)
    expect(s1.placedParts.length).toBe(s0.placedParts.length + 1)

    // Two pinches back to back on a leg step: still one step and one leg (cooldown + in-flight guard).
    expect(s1.ghostType).toBe("leg")
    await it.trigger(btn)
    await it.trigger(btn)
    await sleep(1200)
    const s2 = c.getState()
    print(`[FLATPACK-LEAF] double press: step ${s1.step} -> ${s2.step}, placed ${s1.placedParts.length} -> ${s2.placedParts.length}`)
    expect(s2.step).toBe(s1.step + 1)
    expect(s2.placedParts.length).toBe(s1.placedParts.length + 1)
    expect(s2.clickCount).toBe(s1.clickCount + 1)

    // After the guard window a new pinch advances normally.
    await it.trigger(btn)
    await sleep(1200)
    expect(c.getState().step).toBe(s2.step + 1)
  }
}
