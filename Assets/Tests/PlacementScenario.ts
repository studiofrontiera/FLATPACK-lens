// Done criterion 1: the flat-pack box sits on the floor in front of me; scanning it lays the work
// area out ahead: the build spot centred and nearest me, the parts in groups on its left and right,
// all inside one field of view.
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
    expect(before.phase).toBe("splash")
    expect(before.reticleVisible).toBe(true)
    expect(before.boxVisible).toBe(true)
    expect(before.splashVisible).toBe(true)
    expect(before.trayVisible).toBe(false)
    // No part is out of the box yet.
    for (const n of c.getPartNames()) {
      expect(findSceneObjectByName(`FP_Part_${n}`).isEnabledInHierarchy).toBe(false)
    }

    // The box: on the floor, in front of the user, within a step or two.
    const cam = c.getCameraWorldPosition()
    const box = c.getBoxWorldPosition()
    const boxHoriz = new vec3(box.x - cam.x, 0, box.z - cam.z).length
    expect(boxHoriz).toBeGreaterThan(60)
    expect(140).toBeGreaterThan(boxHoriz)
    const fwd = c.getCameraForward()
    expect(box.sub(cam).dot(fwd)).toBeGreaterThan(30)
    expect(2).toBeGreaterThan(Math.abs(box.y - c.getFloorY()))

    await new FlatpackLeafInteractor().begin("table")

    const s = c.getState()
    expect(s.placed).toBe(true)
    expect(s.reticleVisible).toBe(false)
    expect(findSceneObjectByName("FP_WorkArea").enabled).toBe(true)
    expect(s.trayVisible).toBe(true)

    // Work zone on the floor straight ahead (centred on the gaze direction), at least 90 cm out
    // and as near as the display allows (flatpack-step-fov checks every step fits the view).
    const mat = c.getMatWorldPosition()
    const horiz = new vec3(mat.x - cam.x, 0, mat.z - cam.z).length
    expect(horiz).toBeGreaterThan(89)
    expect(421).toBeGreaterThan(horiz)
    const rel = mat.sub(cam)
    expect(3).toBeGreaterThan(Math.abs(rel.x * fwd.z - rel.z * fwd.x))
    expect(cam.y - mat.y).toBeGreaterThan(30)
    // The area is in front of the user (along the eye's horizontal look direction).
    expect(mat.sub(cam).dot(fwd)).toBeGreaterThan(30)

    // Parts lie on the floor in groups LEFT and RIGHT of the build spot (area frame: +X right,
    // +Z toward the user), spread symmetrically about it; none in the lane in front of or behind it.
    const tray = c.getTrayInMatFrame()
    const build = c.getBuildInMatFrame()
    expect(8).toBeGreaterThan(Math.abs(tray.y))
    const inv = findSceneObjectByName("FP_WorkArea").getTransform().getInvertedWorldTransform()
    let minX = 1e9, maxX = -1e9
    for (const n of c.getPartNames()) {
      const q = inv.multiplyPoint(findSceneObjectByName(`FP_Part_${n}`).getTransform().getWorldPosition())
      minX = Math.min(minX, q.x)
      maxX = Math.max(maxX, q.x)
      // Every part lies in a side group: nothing in the lane in front of or behind the build spot.
      expect(Math.abs(q.x - build.x)).toBeGreaterThan(20)
    }
    expect(build.x - 25).toBeGreaterThan(minX)
    expect(maxX).toBeGreaterThan(build.x + 25)
    expect(15).toBeGreaterThan(Math.abs((minX + maxX) / 2 - build.x))

    // Build (finished-piece extent) + every layout part fit one Specs field of view (~32 x 37 deg)
    // from the user's eye.
    const fov = angularExtent(c.getLayoutPoints(), cam, fwd)
    print(`[FLATPACK-LEAF] placement ok: box=${boxHoriz.toFixed(1)} horiz=${horiz.toFixed(1)} drop=${(cam.y - mat.y).toFixed(1)} trayX=${tray.x.toFixed(1)} buildX=${build.x.toFixed(1)} fov=${fov.w.toFixed(1)}x${fov.h.toFixed(1)}deg`)
    expect(32).toBeGreaterThan(fov.w)
    expect(37).toBeGreaterThan(fov.h)
  }
}

/** Smallest yaw/pitch-aligned angular box (degrees) containing all points, seen from eye. */
function angularExtent(points: vec3[], eye: vec3, fwd: vec3): {w: number, h: number} {
  // Express each direction in the eye's horizontal frame (x right, y up, looking down -z).
  const right = fwd.cross(vec3.up())
  const dirs = points.map((p) => { const d = p.sub(eye); return new vec3(d.dot(right), d.y, -d.dot(fwd)) })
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
