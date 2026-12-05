// Done criterion 1: pinching places the work surface in front of me; the tray appears at its left.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class PlacementScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const before = c.getState()
    expect(before.placed).toBe(false)
    expect(before.reticleVisible).toBe(true)
    expect(findSceneObjectByName("FP_WorkArea").enabled).toBe(false)

    await new FlatpackLeafInteractor().placeSurface()

    const s = c.getState()
    expect(s.placed).toBe(true)
    expect(s.reticleVisible).toBe(false)
    expect(findSceneObjectByName("FP_WorkArea").enabled).toBe(true)
    expect(s.trayVisible).toBe(true)

    // In front of the user, within reach, below eye level.
    const cam = c.getCameraWorldPosition()
    const mat = c.getMatWorldPosition()
    const horiz = new vec3(mat.x - cam.x, 0, mat.z - cam.z).length
    expect(horiz).toBeGreaterThan(39)
    expect(120.5).toBeGreaterThan(horiz)
    expect(cam.y - mat.y).toBeGreaterThan(30)
    // Camera starts looking down -Z: mat is in front (negative z).
    expect(cam.z - mat.z).toBeGreaterThan(30)

    // Tray at the left edge of the mat (mat frame: +Z toward user, -X = user's left), raised.
    const tray = c.getTrayInMatFrame()
    expect(-30).toBeGreaterThan(tray.x)
    expect(tray.y).toBeGreaterThan(10)
    print(`[FLATPACK-LEAF] placement ok: horiz=${horiz.toFixed(1)} drop=${(cam.y - mat.y).toFixed(1)} trayX=${tray.x.toFixed(1)}`)
  }
}
