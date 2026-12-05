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
  /** Pinch the placement reticle (the mat footprint) to place the work surface. */
  async placeSurface(): Promise<void> {
    const reticle = findInteractablesByName("FP_Reticle", undefined, true)[0]
    if (!reticle) throw new Error("FP_Reticle interactable not found or not enabled")
    await this.trigger(reticle)
    await sleep(300)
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
  async dragPartTo(partName: string, target: () => vec3, durationMs = 1500): Promise<void> {
    const part = this.part(partName)
    const so = part.getSceneObject()
    const v = new vec3(0, 0.5, 0)
    const steer = () => {
      const pos = so.getTransform().getWorldPosition()
      const ray = pos.sub(fp().getCameraWorldPosition()).normalize()
      const full = target().sub(pos)
      // Steer across the view only (a far-field ray has little depth control).
      const rem = full.sub(ray.uniformScale(full.dot(ray)))
      // Damped homing: small gain + cap so the lagging manipulation never overshoots,
      // and a deadband so the part settles instead of jittering on the target.
      let step = rem.length < 2 ? vec3.zero() : rem.uniformScale(0.12)
      if (step.length > 2) step = step.normalize().uniformScale(2)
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
  }

  private part(partName: string): Interactable {
    const part = findInteractablesByName(`FP_Part_${partName}`, undefined, true)[0]
    if (!part) throw new Error(`FP_Part_${partName} interactable not found or not enabled`)
    return part
  }
}
