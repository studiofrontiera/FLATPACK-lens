// Shared LEAF helpers for FLATPACK scenarios.
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackController} from "../Scripts/FlatpackController"

export function fp(): FlatpackController {
  const c = FlatpackController.instance
  if (!c) throw new Error("FlatpackController.instance is null (controller not awake)")
  return c
}

export class FlatpackLeafInteractor extends DefaultLeafInteractor {
  /** Pinch a UIKit button / interactable by scene-object name (must be enabled). */
  async press(name: string, waitMs = 400): Promise<void> {
    const i = findInteractablesByName(name, undefined, true)[0]
    if (!i) throw new Error(`${name} interactable not found or not enabled`)
    await this.trigger(i)
    await sleep(waitMs)
  }

  /** Wait (polling) until the controller reaches a phase. */
  async waitPhase(phase: string, timeoutMs = 6000): Promise<void> {
    const t0 = getTime()
    while (fp().getState().phase !== phase) {
      if ((getTime() - t0) * 1000 > timeoutMs) throw new Error(`phase ${fp().getState().phase}, expected ${phase}`)
      await sleep(100)
    }
  }

  /** Scan stand-in: pinch the box label -> product card -> "What's in the box" -> parts on the floor. */
  async scanBox(): Promise<void> {
    await this.press("FP_BoxLabel", 100)
    await this.waitPhase("product")
    await this.openBox()
  }

  /** Chooser fallback: "Choose what to build" (from the splash) -> product button -> card -> inventory. */
  async choose(id: string): Promise<void> {
    if (fp().getState().phase === "splash") await this.press("FP_ChooseButton", 500)
    await this.waitPhase("chooser")
    await this.press(`FP_Choose_${id}`, 100)
    await this.waitPhase("product")
    await this.openBox()
  }

  /** Product card "What's in the box" -> the parts fly out and land on the floor. */
  async openBox(): Promise<void> {
    // The UIKit button finishes setting up a frame or two after the card appears.
    const t0 = getTime()
    while (!findInteractablesByName("FP_BoxButton", undefined, true)[0] && getTime() - t0 < 2) await sleep(100)
    await this.press("FP_BoxButton", 100)
    await this.waitPhase("inventory", 2000)
    await sleep(2200)
  }

  /** Inventory card Start -> step 1. */
  async start(): Promise<void> {
    await this.press("FP_StartButton", 400)
    await this.waitPhase("build", 2000)
  }

  /** Splash -> product inventory (box scan for the table, chooser otherwise) -> step 1. */
  async begin(id = "table"): Promise<void> {
    if (id === "table" && fp().getState().phase === "splash") await this.scanBox()
    else await this.choose(id)
    await this.start()
  }

  /** Legacy name kept for older scenarios: the table flow up to step 1. */
  async placeSurface(): Promise<void> {
    await this.begin("table")
  }

  /** Finish the current build with Done presses (one per remaining step). */
  async finishWithDone(): Promise<void> {
    const s = fp().getState()
    for (let i = s.step; i < s.totalSteps; i++) await this.pressDone()
    await sleep(1800) // flip / pop, then the completion card
  }

  /** Completion card "Build another" -> chooser. */
  async buildAnother(): Promise<void> {
    await this.press("FP_BuildAnother", 500)
    await this.waitPhase("chooser", 2000)
  }

  /** First layout part (not yet placed) with this letter. */
  partFor(letter: string): string {
    const c = fp()
    const placed = c.getState().placedParts
    const slot = c.getProductDef().slots.find((x) => x.letter === letter && !placed.includes(x.name))
    if (!slot) throw new Error(`no unplaced part ${letter}`)
    return slot.name
  }

  /** Tap a layout part: one real pinch (press + release, no drag) on FP_Part_<name>. */
  async tapPart(partName: string, waitMs = 1200): Promise<void> {
    await this.trigger(this.part(partName))
    await sleep(waitMs)
  }

  /** Hover a part (or tag) for ms, running check() halfway through while the hover is held. */
  async hoverDuring(objName: string, ms: number, check: () => void): Promise<void> {
    const i = findInteractablesByName(objName, undefined, true)[0]
    if (!i) throw new Error(`${objName} interactable not found or not enabled`)
    const h = this.hover(i, ms)
    await sleep(ms / 2)
    check()
    await h
  }

  /** Tap a letter tag on the floor (FP_Tag_<letter>). */
  async tapTag(letter: string, waitMs = 1200): Promise<void> {
    await this.press(`FP_Tag_${letter}`, waitMs)
  }

  /** Pinch the UIKit Done button on the instruction card. */
  async pressDone(): Promise<void> {
    const btn = findInteractablesByName("FP_DoneButton", undefined, true)[0]
    if (!btn) throw new Error("FP_DoneButton interactable not found or not enabled")
    await this.trigger(btn)
    // Done flies the part in over 0.45 s, then ignores presses for 0.4 s after the step advances.
    await sleep(1200)
  }

  /**
   * Grab a tray part (real InteractionKit manipulation) and move it by a small per-frame
   * world-space step. LEAF applies the drag vector on EVERY drag update, so keep it small.
   */
  async dragPart(partName: string, perFrame: vec3, durationMs = 600): Promise<void> {
    const part = this.part(partName)
    await this.drag(part, perFrame, durationMs)
    await sleep(300)
  }

  /**
   * Grab a tray part and steer it to a world target, then release (real grab/move/release).
   * The per-frame drag vector is mutated each update to home in on the target.
   */
  async dragPartTo(partName: string, target: () => vec3, durationMs = 1500): Promise<vec3> {
    const part = this.part(partName)
    const so = part.getSceneObject()
    const v = new vec3(0, 0.5, 0)
    let last = so.getTransform().getWorldPosition()
    const steer = () => {
      const pos = so.getTransform().getWorldPosition()
      last = pos
      const eye = fp().getCameraWorldPosition()
      const ray = pos.sub(eye).normalize()
      const full = target().sub(pos)
      // Steer across the view (a far-field ray has little depth control). rem is the target's
      // offset from the eye->part line; moving the part by d shifts that line at the target by
      // d * (target distance / part distance), so scale steps by the inverse ratio to stay stable
      // when the manipulation pulls the part close to the eye.
      const rem = full.sub(ray.uniformScale(full.dot(ray)))
      const k = Math.min(1, pos.sub(eye).length / Math.max(1, target().sub(eye).length))
      // Damped homing: small gain + cap so the lagging manipulation never overshoots,
      // and a deadband so the part settles instead of jittering on the target.
      let step = rem.length < 2 ? vec3.zero() : rem.uniformScale(0.12 * k)
      if (step.length > 2 * k) step = step.normalize().uniformScale(2 * k)
      // Gentle depth pull so the part does not collapse onto the eye.
      const depth = Math.max(-1, Math.min(1, full.dot(ray) * 0.03))
      step = step.add(ray.uniformScale(depth))
      v.x = step.x
      v.y = step.y
      v.z = step.z
    }
    const unsub = part.onDragUpdate.add(steer)
    try {
      await this.drag(part, v, durationMs)
    } finally {
      unsub()
    }
    await sleep(300)
    return last
  }

  private part(partName: string): Interactable {
    const part = findInteractablesByName(`FP_Part_${partName}`, undefined, true)[0]
    if (!part) throw new Error(`FP_Part_${partName} interactable not found or not enabled`)
    return part
  }
}
