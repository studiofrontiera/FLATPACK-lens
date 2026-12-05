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

    // Tray at the left of the build (mat frame: +Z toward user, -X = user's left), raised.
    const tray = c.getTrayInMatFrame()
    const build = c.getBuildInMatFrame()
    expect(0).toBeGreaterThan(tray.x)
    expect(build.x - 20).toBeGreaterThan(tray.x)
    expect(tray.y).toBeGreaterThan(10)

    // Build (finished-table extent) + every tray part fit one Specs field of view (~32 x 37 deg)
    // from the user's eye.
    const fov = angularExtent(c.getLayoutPoints(), cam)
    print(`[FLATPACK-LEAF] placement ok: horiz=${horiz.toFixed(1)} drop=${(cam.y - mat.y).toFixed(1)} trayX=${tray.x.toFixed(1)} buildX=${build.x.toFixed(1)} fov=${fov.w.toFixed(1)}x${fov.h.toFixed(1)}deg`)
    expect(32).toBeGreaterThan(fov.w)
    expect(37).toBeGreaterThan(fov.h)
  }
}

/** Smallest yaw/pitch-aligned angular box (degrees) containing all points, seen from eye. */
function angularExtent(points: vec3[], eye: vec3): {w: number, h: number} {
  const dirs = points.map((p) => p.sub(eye))
  let yaw = 0, pitch = 0, w = 0, h = 0
  for (let it = 0; it < 25; it++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const d of dirs) {
      // Rotate into a view frame looking down -Z after yaw (about Y) then pitch (about X).
      const cy = Math.cos(-yaw), sy = Math.sin(-yaw)
      const qx = d.x * cy + d.z * sy, qz0 = -d.x * sy + d.z * cy
      const cp = Math.cos(-pitch), sp = Math.sin(-pitch)
      const qy = d.y * cp - qz0 * sp, qz = d.y * sp + qz0 * cp
      const ax = Math.atan2(qx, -qz), ay = Math.atan2(qy, -qz)
      x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); y0 = Math.min(y0, ay); y1 = Math.max(y1, ay)
    }
    w = (x1 - x0) * 180 / Math.PI
    h = (y1 - y0) * 180 / Math.PI
    yaw -= (x0 + x1) / 2
    pitch += (y0 + y1) / 2
  }
  return {w, h}
}
