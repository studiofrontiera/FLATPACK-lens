// FLATPACK — AR side-table assembly guide for Specs.
//
// One controller builds the whole experience at runtime from procedural meshes
// at real scale (centimetres):
//   placement reticle -> work mat + parts tray -> 7 guided steps (ghost + arrow +
//   instruction card + Done button) -> completion card with total time.
//
// Stand-in (per the design brief): the real version would recognise real parts.
// Here the parts are VIRTUAL, sitting in a floating tray; the user grabs one
// (InteractionKit grab) and drops it on its ghost, or pinches Done.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {TargetingMode} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {InteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {HandInputData} from "InteractionKit.lspkg/Providers/HandInputData/HandInputData"
import {InteractableManipulation} from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {System3} from "UIKit.lspkg/Scripts/Themes/System-3.0/System3"
import {ThemeService} from "UIKit.lspkg/Scripts/Themes/ThemeService"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"

// Vertex-coloured unlit material (Vertex Color = Base Color). Shading is baked
// into vertex colours so the parts read as 3D without scene lights.
const PART_MAT = requireAsset("../Materials/PartVC.mat") as Material
const GLOW_MAT = requireAsset("../Materials/GhostGlow.mat") as Material
const CLICK_SFX = requireAsset("../Audio/click.wav") as AudioTrackAsset
const ERROR_SFX = requireAsset("../Audio/error.wav") as AudioTrackAsset

// ─── Placement ──────────────────────────────────────────────────────────────
// DeviceTracking(World) puts the head at the origin at session start. The work
// surface is a virtual plane SURFACE_DROP_CM below the eyes (user kneeling at a
// floor / low table). The reticle sits where the gaze meets that plane.
const SURFACE_DROP_CM = 50
// The finished table is 40 x 47 cm at real scale: it alone spans ~27 deg at 1.1 m. The surface
// lands ~1.1 m out so the build AND the tray fit one Specs field of view (~32 x 37 deg).
const PLACE_DEFAULT_DIST = 100
const PLACE_MIN_DIST = 70
const PLACE_MAX_DIST = 110

// ─── Work surface + layout (mat-local: +Z toward the user, +X user's right) ──
const MAT_W = 80
const MAT_D = 60
const MAT_T = 0.4
const BUILD_POS = new vec3(8, MAT_T / 2, 0)     // build sits right of centre; tray on the left
// Parts rack behind-left of the build, 12 cm up. Being farther away than the build it costs
// little view angle; it shows left of and through the open table frame. Laid out so that, from
// the user's eye, the centre of every part still in the rack is unobstructed (a ray grab or a
// pinch lands on it): tabletop standing at the back, shelf standing back-right (seen through the
// frame), four legs upright in a spaced row in front-left of the tabletop, bolts in front.
// Boards lean back toward the user.
const TRAY_POS = new vec3(-14, 12, -52)
const TRAY_YAW_DEG = 0
const BOARD_LEAN_DEG = 10
const TRAY_W = 70
const TRAY_D = 40
const TRAY_DX = 10                              // plate centre offset to the right
const TRAY_DZ = 7                               // plate centre offset toward the user
const CARD_POS = new vec3(0, 60, -30) // above and behind the build, clear of the rack
const CARD_W = 34
const CARD_H = 11
const DONE_D = 8
// Mistake hint overlays the instruction card (always in view, never occluded by parts).
const HINT_POS = CARD_POS.add(new vec3(0, 0, 1.5))

// ─── Parts (real scale, cm) ─────────────────────────────────────────────────
const TOP = {w: 40, t: 2}
const LEG = {w: 4, h: 45}
const SHELF = {w: 34, t: 1.5}
const BOLT = {r: 0.5, h: 6}
const LEG_INSET = 18          // leg centre from the build centre (top half-width minus 2)
const SHELF_Y = TOP.t + 30    // shelf height above the (upside-down) top
const SNAP_CM = 15            // max offset from the eye->part ray to the ghost to snap in
const SNAP_DEPTH_CM = 45      // how far BEYOND the ghost (along the ray) still counts

const GHOST_PERIOD = 1.2
const HINT_SECONDS = 2.0
const DONE_COOLDOWN_S = 0.4   // a second Done press inside this window is ignored

const WOOD = new vec4(0.95, 0.80, 0.56, 1)
const METAL = new vec4(0.85, 0.87, 0.92, 1)
const CYAN = new vec4(0.25, 0.9, 1.0, 1)
const GHOST_FILL = new vec4(0.06, 0.24, 0.30, 1)
const WHITE = new vec4(1, 1, 1, 1)
const DIM_CYAN = new vec4(0.55, 0.95, 1, 1)
const AMBER = new vec4(1, 0.72, 0.25, 1)
// One light palette for the additive display: cyan accents, white/pale-cyan text, amber only for
// mistakes. Fills stay dim (additive: they read as a faint tint, never as solid dark blocks).
const EDGE = new vec4(0.2, 0.72, 0.88, 1)
const MAT_FILL = new vec4(0.04, 0.10, 0.12, 1)
const PLATE = new vec4(0.10, 0.16, 0.19, 1)
const PLATE_WARN = new vec4(0.22, 0.13, 0.04, 1)
const GHOST_FADE_S = 0.35
const ARROW_FADE_S = 0.3
const POP_S = 0.28
const POP_AMOUNT = 0.07
const LIGHT_DIR = new vec3(0.35, 1, 0.55).normalize()

type PartType = "top" | "leg" | "shelf" | "bolts"

interface StepDef {
  type: PartType
  text: string
  pos: vec3      // build-local target position
  rot: quat      // build-local target rotation
}

interface Part {
  name: string
  type: PartType
  so: SceneObject
  visuals: RenderMeshVisual[]
  slotPos: vec3
  slotRot: quat
  interactable: Interactable
  collider: ColliderComponent
  manip: InteractableManipulation
  placed: boolean
  held: boolean
}

interface Tween {
  so: SceneObject
  fromP: vec3
  toP: vec3
  fromR: quat
  toR: quat
  t: number
  dur: number
  done?: () => void
}

const Q0 = quat.quatIdentity()
const deg = (d: number) => d * Math.PI / 180

const STEPS: StepDef[] = [
  {type: "top", text: "Lay the tabletop face down", pos: new vec3(0, TOP.t / 2, 0), rot: Q0},
  {type: "leg", text: "Screw first leg into corner", pos: new vec3(-LEG_INSET, TOP.t + LEG.h / 2, -LEG_INSET), rot: Q0},
  {type: "leg", text: "Second leg, next corner", pos: new vec3(LEG_INSET, TOP.t + LEG.h / 2, -LEG_INSET), rot: Q0},
  {type: "leg", text: "Third leg, opposite corner", pos: new vec3(-LEG_INSET, TOP.t + LEG.h / 2, LEG_INSET), rot: Q0},
  {type: "leg", text: "Last leg in the final corner", pos: new vec3(LEG_INSET, TOP.t + LEG.h / 2, LEG_INSET), rot: Q0},
  {type: "shelf", text: "Slide shelf onto the leg brackets", pos: new vec3(0, SHELF_Y, 0), rot: Q0},
  {type: "bolts", text: "Fix shelf with four bolts", pos: new vec3(0, SHELF_Y + 1, 0), rot: Q0},
]

// Bolt positions inside the bolt pack, in the build (vertical through the shelf
// corners into the legs) and in the tray (lying side by side).
const BOLT_BUILD = [
  new vec3(-16.5, 0, -16.5), new vec3(16.5, 0, -16.5), new vec3(-16.5, 0, 16.5), new vec3(16.5, 0, 16.5),
]
const BOLT_TRAY = [new vec3(-4.5, 0, 0), new vec3(-1.5, 0, 0), new vec3(1.5, 0, 0), new vec3(4.5, 0, 0)]
const BOLT_TRAY_ROT = quat.fromEulerAngles(deg(90), 0, 0)

// ─── Procedural geometry ────────────────────────────────────────────────────

class Geo {
  data: number[] = []
  idx: number[] = []
  count = 0

  private shade(c: vec4, n: vec3, flat: boolean): vec4 {
    if (flat) return c
    const k = 0.58 + 0.42 * Math.max(0, n.dot(LIGHT_DIR))
    return new vec4(c.x * k, c.y * k, c.z * k, c.w)
  }

  quad(a: vec3, b: vec3, c: vec3, d: vec3, n: vec3, col: vec4, flat = false): void {
    const s = this.shade(col, n, flat)
    for (const p of [a, b, c, d]) this.data.push(p.x, p.y, p.z, n.x, n.y, n.z, s.x, s.y, s.z, s.w)
    const v = this.count
    this.idx.push(v, v + 1, v + 2, v, v + 2, v + 3)
    this.count += 4
  }

  // Axis-aligned box centred at c with full sizes sx, sy, sz.
  box(c: vec3, sx: number, sy: number, sz: number, col: vec4, flat = false): void {
    const x = sx / 2, y = sy / 2, z = sz / 2
    const P = (px: number, py: number, pz: number) => new vec3(c.x + px, c.y + py, c.z + pz)
    this.quad(P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z), new vec3(0, 0, 1), col, flat)
    this.quad(P(x, -y, -z), P(-x, -y, -z), P(-x, y, -z), P(x, y, -z), new vec3(0, 0, -1), col, flat)
    this.quad(P(x, -y, z), P(x, -y, -z), P(x, y, -z), P(x, y, z), new vec3(1, 0, 0), col, flat)
    this.quad(P(-x, -y, -z), P(-x, -y, z), P(-x, y, z), P(-x, y, -z), new vec3(-1, 0, 0), col, flat)
    this.quad(P(-x, y, z), P(x, y, z), P(x, y, -z), P(-x, y, -z), new vec3(0, 1, 0), col, flat)
    this.quad(P(-x, -y, -z), P(x, -y, -z), P(x, -y, z), P(-x, -y, z), new vec3(0, -1, 0), col, flat)
  }

  // Cylinder along Y centred at c.
  cylinder(c: vec3, r: number, h: number, col: vec4, seg = 12): void {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const p0 = new vec3(Math.cos(a0) * r, 0, Math.sin(a0) * r)
      const p1 = new vec3(Math.cos(a1) * r, 0, Math.sin(a1) * r)
      const n = new vec3(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2))
      const lo = c.add(new vec3(0, -h / 2, 0)), hi = c.add(new vec3(0, h / 2, 0))
      this.quad(lo.add(p1), lo.add(p0), hi.add(p0), hi.add(p1), n, col)
      this.quad(hi, hi.add(p0), hi.add(p1), hi, new vec3(0, 1, 0), col)
    }
  }

  // Tube through a polyline (for the arrow), plus a cone head at the end.
  tube(pts: vec3[], r: number, col: vec4, seg = 8): void {
    const ring = (p: vec3, dir: vec3): vec3[] => {
      const up = Math.abs(dir.y) > 0.9 ? new vec3(1, 0, 0) : new vec3(0, 1, 0)
      const u = dir.cross(up).normalize()
      const v = dir.cross(u).normalize()
      const out: vec3[] = []
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2
        out.push(p.add(u.uniformScale(Math.cos(a) * r)).add(v.uniformScale(Math.sin(a) * r)))
      }
      return out
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const d = pts[k + 1].sub(pts[k]).normalize()
      const r0 = ring(pts[k], d), r1 = ring(pts[k + 1], d)
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg
        const n = r0[i].add(r0[j]).uniformScale(0.5).sub(pts[k]).normalize()
        this.quad(r0[i], r0[j], r1[j], r1[i], n, col, true)
      }
    }
  }

  cone(base: vec3, tip: vec3, r: number, col: vec4, seg = 10): void {
    const dir = tip.sub(base).normalize()
    const up = Math.abs(dir.y) > 0.9 ? new vec3(1, 0, 0) : new vec3(0, 1, 0)
    const u = dir.cross(up).normalize()
    const v = dir.cross(u).normalize()
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const p0 = base.add(u.uniformScale(Math.cos(a0) * r)).add(v.uniformScale(Math.sin(a0) * r))
      const p1 = base.add(u.uniformScale(Math.cos(a1) * r)).add(v.uniformScale(Math.sin(a1) * r))
      const n = p0.add(p1).uniformScale(0.5).sub(base).normalize()
      this.quad(p0, p1, tip, tip, n, col, true)
      this.quad(p1, p0, base, base, dir.uniformScale(-1), col, true)
    }
  }

  // Flat ring in XZ (for the placement reticle).
  ring(c: vec3, r0: number, r1: number, col: vec4, seg = 40): void {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const P = (r: number, a: number) => new vec3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r)
      this.quad(P(r0, a0), P(r0, a1), P(r1, a1), P(r1, a0), new vec3(0, 1, 0), col, true)
    }
  }

  // Rectangle outline in XZ.
  outline(c: vec3, w: number, d: number, line: number, col: vec4): void {
    this.box(c.add(new vec3(0, 0, d / 2)), w, 0.2, line, col, true)
    this.box(c.add(new vec3(0, 0, -d / 2)), w, 0.2, line, col, true)
    this.box(c.add(new vec3(w / 2, 0, 0)), line, 0.2, d, col, true)
    this.box(c.add(new vec3(-w / 2, 0, 0)), line, 0.2, d, col, true)
  }

  mesh(): RenderMesh {
    const b = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3, normalized: true},
      {name: "color", components: 4},
    ])
    b.topology = MeshTopology.Triangles
    b.indexType = MeshIndexType.UInt16
    b.appendVerticesInterleaved(this.data)
    b.appendIndices(this.idx)
    b.updateMesh()
    return b.getMesh()
  }
}

function partGeo(type: PartType, col: vec4, boltLayout: vec3[] = BOLT_BUILD, boltRot: quat = Q0): Geo {
  const g = new Geo()
  if (type === "top") g.box(vec3.zero(), TOP.w, TOP.t, TOP.w, col)
  else if (type === "leg") g.box(vec3.zero(), LEG.w, LEG.h, LEG.w, col)
  else if (type === "shelf") g.box(vec3.zero(), SHELF.w, SHELF.t, SHELF.w, col)
  else {
    // Bolts are drawn by the caller per child (layout differs tray vs build).
    for (const p of boltLayout) {
      const sub = new Geo()
      sub.cylinder(vec3.zero(), BOLT.r, BOLT.h, col)
      sub.cylinder(new vec3(0, BOLT.h / 2, 0), BOLT.r * 1.8, 0.5, col) // head
      // rotate + translate the sub geometry into g
      for (let i = 0; i < sub.data.length; i += 10) {
        const pp = boltRot.multiplyVec3(new vec3(sub.data[i], sub.data[i + 1], sub.data[i + 2])).add(p)
        const nn = boltRot.multiplyVec3(new vec3(sub.data[i + 3], sub.data[i + 4], sub.data[i + 5]))
        g.data.push(pp.x, pp.y, pp.z, nn.x, nn.y, nn.z,
          sub.data[i + 6], sub.data[i + 7], sub.data[i + 8], sub.data[i + 9])
      }
      for (const k of sub.idx) g.idx.push(k + g.count)
      g.count += sub.count
    }
  }
  return g
}

// Ghost: dim translucent fill (additive) plus bright edges so it reads as a glowing outline.
function ghostGeo(type: PartType): Geo {
  const g = partGeo(type, type === "bolts" ? CYAN : GHOST_FILL)
  const dims: Record<string, vec3> = {
    top: new vec3(TOP.w, TOP.t, TOP.w), leg: new vec3(LEG.w, LEG.h, LEG.w), shelf: new vec3(SHELF.w, SHELF.t, SHELF.w),
  }
  const d = dims[type]
  if (d) {
    const e = 0.35, x = d.x / 2, y = d.y / 2, z = d.z / 2
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) g.box(new vec3(0, sy * y, sz * z), d.x + e, e, e, CYAN, true)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(new vec3(sx * x, 0, sz * z), e, d.y + e, e, CYAN, true)
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.box(new vec3(sx * x, sy * y, 0), e, e, d.z + e, CYAN, true)
  }
  return g
}

function obj(parent: SceneObject | null, name: string, pos?: vec3, rot?: quat): SceneObject {
  const so = global.scene.createSceneObject(name)
  if (parent) so.setParent(parent)
  if (pos) so.getTransform().setLocalPosition(pos)
  if (rot) so.getTransform().setLocalRotation(rot)
  return so
}

function visual(so: SceneObject, mesh: RenderMesh, mat: Material): RenderMeshVisual {
  const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
  rmv.mesh = mesh
  rmv.mainMaterial = mat
  return rmv
}

function boxCollider(so: SceneObject, size: vec3): ColliderComponent {
  const col = so.createComponent("Physics.ColliderComponent") as ColliderComponent
  const shape = Shape.createBoxShape()
  shape.size = size
  col.shape = shape
  return col
}

function txt(host: SceneObject, s: string, size: number, w: number, h: number,
    color: vec4, weight = 500, wrap = false): Text {
  const t = host.createComponent("Component.Text") as Text
  t.text = s
  t.depthTest = true
  t.size = size
  t.weight = weight
  t.layoutRect = Rect.create(-w / 2, w / 2, -h / 2, h / 2)
  t.horizontalOverflow = wrap ? HorizontalOverflow.Wrap : HorizontalOverflow.Overflow
  t.horizontalAlignment = HorizontalAlignment.Center
  t.verticalAlignment = VerticalAlignment.Center
  t.textFill.mode = TextFillMode.Solid
  t.textFill.color = color
  return t
}

const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  return `${m < 10 ? "0" : ""}${m}:${s % 60 < 10 ? "0" : ""}${s % 60}`
}

const NAME_OF: Record<PartType, string> = {top: "the tabletop", leg: "a leg", shelf: "the shelf", bolts: "the bolts"}

/** Snapshot of the flow, for LEAF tests and debugging. */
export interface FlatpackState {
  placed: boolean
  step: number          // 0-based current step; == STEPS.length when complete
  totalSteps: number
  complete: boolean
  counterText: string
  instructionText: string
  instructionWords: number
  ghostVisible: boolean
  ghostType: string
  ghostPulseScale: number
  arrowVisible: boolean
  trayVisible: boolean
  reticleVisible: boolean
  mistakeVisible: boolean
  mistakeText: string
  flashingPart: string
  clickCount: number
  lastClickStep: number
  completionVisible: boolean
  completionText: string
  totalTimeText: string
  placedParts: string[]
}

@component
export class FlatpackController extends BaseScriptComponent {
  static instance: FlatpackController | null = null

  private cam!: SceneObject
  private root!: SceneObject
  private reticle!: SceneObject
  private reticlePrompt!: Text
  private matRoot!: SceneObject
  private buildRoot!: SceneObject
  private tray!: SceneObject
  private ghostRoot!: SceneObject
  private ghosts: SceneObject[] = []
  private arrow!: SceneObject
  private arrowVisual!: RenderMeshVisual
  private card!: SceneObject
  private counterText!: Text
  private instructionText!: Text
  private doneBtn!: SceneObject
  private hint!: SceneObject
  private hintText!: Text
  private completeCard!: SceneObject
  private completeTime!: Text
  private clickEmitter!: SceneObject
  private clickAudio!: AudioComponent
  private errorAudio!: AudioComponent

  private ghostMat!: Material          // flash material for the correct tray part
  private ghostMats: Material[] = []    // one per ghost so one can fade out while the next fades in
  private ghostAlpha: number[] = []
  private arrowAlpha = 0
  private pops: {so: SceneObject, t: number}[] = []
  private arrowMat!: Material
  private matSurfaceMat!: Material

  private parts: Part[] = []
  private tweens: Tween[] = []

  private placed = false
  private step = 0
  private clock = 0
  private startTime = 0
  private endTime = 0
  private ghostShownAt = 0
  private hintUntil = -1
  private flashPart: Part | null = null
  private wrongHeld: Part | null = null   // the hint stays up while a wrong part is held
  private clickCount = 0
  private lastClickStep = -1
  private lastDoneAt = -1e9
  private committing = false
  private donePressStart = 0      // clock when the current Done press began
  private donePressPoke = false   // that press came from fingertip contact (Poke)
  private lastPinchAt = -1e9      // clock of the latest hand pinch-down   // a part is flying in; its step has not advanced yet
  private ghostScale = 1

  onAwake(): void {
    FlatpackController.instance = this
    ThemeService.getInstance().setTheme(System3)

    this.root = this.getSceneObject()
    this.cam = this.findCamera()

    this.ghostMat = GLOW_MAT.clone()
    this.ghostMat.mainPass.blendMode = BlendMode.Add
    this.arrowMat = GLOW_MAT.clone()
    this.arrowMat.mainPass.blendMode = BlendMode.Add
    this.matSurfaceMat = GLOW_MAT.clone()
    this.matSurfaceMat.mainPass.blendMode = BlendMode.Add

    this.buildReticle()
    this.buildWorkArea()

    this.createEvent("OnStartEvent").bind(() => this.bindInteractions())
    this.createEvent("UpdateEvent").bind(() => this.update(getDeltaTime()))
  }

  // ─── Construction ───────────────────────────────────────────────────────

  private findCamera(): SceneObject {
    const n = global.scene.getRootObjectsCount()
    for (let i = 0; i < n; i++) {
      const so = global.scene.getRootObject(i)
      if (so.getComponent("Component.Camera")) return so
    }
    return this.root
  }

  private buildReticle(): void {
    this.reticle = obj(this.root, "FP_Reticle", new vec3(0, -SURFACE_DROP_CM, -PLACE_DEFAULT_DIST))
    const g = new Geo()
    g.ring(vec3.zero(), 5, 7, CYAN)
    g.ring(vec3.zero(), 0, 1.2, CYAN)
    g.outline(vec3.zero(), MAT_W, MAT_D, 0.8, EDGE)
    visual(this.reticle, g.mesh(), this.matSurfaceMat)
    // The whole mat footprint is the pinch target: big and easy to hit.
    boxCollider(this.reticle, new vec3(MAT_W, 4, MAT_D))
    this.reticle.createComponent(Interactable.getTypeName())

    const prompt = obj(this.reticle, "FP_ReticlePrompt", new vec3(0, 24, 0))
    this.reticlePrompt = txt(prompt, "Pinch here to place your work mat", 130, 80, 8, WHITE, 600)
  }

  private buildWorkArea(): void {
    this.matRoot = obj(this.root, "FP_WorkArea")
    this.matRoot.enabled = false

    // Work mat: translucent glow on an additive display (dim fill + bright edge).
    const mat = obj(this.matRoot, "FP_Mat")
    const g = new Geo()
    g.box(vec3.zero(), MAT_W, MAT_T, MAT_D, MAT_FILL, true)
    g.outline(new vec3(0, MAT_T / 2 + 0.1, 0), MAT_W, MAT_D, 0.6, EDGE)
    visual(mat, g.mesh(), this.matSurfaceMat)

    this.buildRoot = obj(this.matRoot, "FP_Build", BUILD_POS)
    this.ghostRoot = obj(this.buildRoot, "FP_Ghost")
    this.buildGhosts()

    this.buildTray()
    this.arrow = obj(this.matRoot, "FP_Arrow")
    this.arrowVisual = visual(this.arrow, new Geo().mesh(), this.arrowMat)

    this.buildCard()
    this.buildHint()
    this.buildCompletion()

    this.clickEmitter = obj(this.buildRoot, "FP_ClickEmitter")
    this.clickAudio = this.clickEmitter.createComponent("Component.AudioComponent") as AudioComponent
    this.clickAudio.audioTrack = CLICK_SFX
    try {
      this.clickAudio.spatialAudio.enabled = true
    } catch (e) {
      print("[FLATPACK] spatial audio unavailable: " + e)
    }
    this.errorAudio = obj(this.matRoot, "FP_ErrorTone").createComponent("Component.AudioComponent") as AudioComponent
    this.errorAudio.audioTrack = ERROR_SFX
  }

  private buildGhosts(): void {
    STEPS.forEach((s, i) => {
      const gso = obj(this.ghostRoot, `FP_Ghost_${i + 1}_${s.type}`, s.pos, s.rot)
      const m = GLOW_MAT.clone()
      m.mainPass.blendMode = BlendMode.Add
      m.mainPass.baseColor = new vec4(0, 0, 0, 1)
      visual(gso, ghostGeo(s.type).mesh(), m)
      gso.enabled = false
      this.ghosts.push(gso)
      this.ghostMats.push(m)
      this.ghostAlpha.push(0)
    })
  }

  private buildTray(): void {
    this.tray = obj(this.matRoot, "FP_Tray", TRAY_POS, quat.fromEulerAngles(0, deg(TRAY_YAW_DEG), 0))
    const plate = obj(this.tray, "FP_TrayPlate")
    const g = new Geo()
    g.box(new vec3(TRAY_DX, 0, TRAY_DZ), TRAY_W, 1, TRAY_D, MAT_FILL, true)
    g.outline(new vec3(TRAY_DX, 0.6, TRAY_DZ), TRAY_W, TRAY_D, 0.6, EDGE)
    visual(plate, g.mesh(), this.matSurfaceMat)

    // Tabletop at the back; shelf back-right, its left edge clear of the tabletop's centre.
    const lean = deg(BOARD_LEAN_DEG)
    const boardR = quat.fromEulerAngles(deg(90) - lean, 0, 0)
    const boardY = (w: number) => 0.7 + (w / 2) * Math.cos(lean)
    this.addPart("top", "top", new vec3(4, boardY(TOP.w), -7), boardR, new vec3(TOP.w, TOP.t + 2, TOP.w))
    this.addPart("shelf", "shelf", new vec3(26, boardY(SHELF.w), -1), boardR,
      new vec3(SHELF.w, SHELF.t + 2, SHELF.w))
    // Legs stand upright 6 cm apart, left of the tabletop's centre, so none hides another.
    ;[-19, -13, -7, -1].forEach((x, i) =>
      this.addPart(`leg${i + 1}`, "leg", new vec3(x, 0.5 + LEG.h / 2, 8), Q0,
        new vec3(LEG.w + 1.5, LEG.h, LEG.w + 1.5)))
    this.addPart("bolts", "bolts", new vec3(-10, 1.5, 20), Q0, new vec3(14, 4, 9))
  }

  private addPart(name: string, type: PartType, pos: vec3, rot: quat, colliderSize: vec3): void {
    const so = obj(this.tray, `FP_Part_${name}`, pos, rot)
    const vis = obj(so, "Visual")
    const visuals: RenderMeshVisual[] = []
    if (type === "bolts") {
      visuals.push(visual(vis, partGeo("bolts", METAL, BOLT_TRAY, BOLT_TRAY_ROT).mesh(), PART_MAT))
    } else {
      visuals.push(visual(vis, partGeo(type, WOOD).mesh(), PART_MAT))
    }
    const collider = boxCollider(so, colliderSize)
    const interactable = so.createComponent(Interactable.getTypeName()) as Interactable
    const manip = so.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation
    manip.setCanTranslate(true)
    manip.setCanRotate(false)
    manip.setCanScale(false)
    this.parts.push({name, type, so, visuals, slotPos: pos, slotRot: rot, interactable, manip, collider,
      placed: false, held: false})
  }

  private buildCard(): void {
    this.card = obj(this.matRoot, "FP_Card", CARD_POS)
    this.card.createComponent("Component.Canvas")
    const plate = this.card.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    plate.size = new vec2(CARD_W, CARD_H)
    plate.cornerRadius = 1.2
    plate.backgroundColor = PLATE
    const counter = obj(this.card, "FP_Counter", new vec3(0, CARD_H / 2 - 2, 0.6))
    this.counterText = txt(counter, "Step 1/7", 80, CARD_W - 3, 2.6, DIM_CYAN, 600)
    const instr = obj(this.card, "FP_Instruction", new vec3(0, -1.2, 0.6))
    this.instructionText = txt(instr, "", 100, CARD_W - 3, 6.6, WHITE, 700, true)

    this.doneBtn = obj(this.card, "FP_DoneButton", new vec3(CARD_W / 2 + 1.5 + DONE_D / 2, 0, 0.6))
    const b = this.doneBtn.createComponent(Button.getTypeName()) as Button
    b.setVariant({shape: "Round", style: "Primary"})
    b.size = new vec3(DONE_D, DONE_D, 1)
    const lbl = obj(this.doneBtn, "Label", new vec3(0, 0, 0.6))
    txt(lbl, "Done", 100, DONE_D, 3, WHITE, 700)
    // Done takes pinches. A fingertip resting on the button (e.g. hovering it before pinching)
    // completes a near-field poke press with no pinch, and the pinch that follows is a second
    // press: one gesture advanced two steps. So a poke-mode press only counts if a hand pinched
    // during it; ray (Indirect) and Direct pinches always count.
    // The Interactable exists only once the button has initialized (replay event: it also fires
    // if initialization already happened).
    b.onInitialized.add(() => {
      const bi = this.doneBtn.getComponent(Interactable.getTypeName()) as Interactable
      if (!bi) return
      bi.onTriggerStart.add((e: InteractorEvent) => {
        this.donePressStart = this.clock
        this.donePressPoke = !!e.interactor && e.interactor.activeTargetingMode === TargetingMode.Poke
      })
    })
    try {
      const hands = HandInputData.getInstance()
      for (const h of ["left", "right"] as const) hands.getHand(h).onPinchDown.add(() => (this.lastPinchAt = this.clock))
    } catch (e) {
      // No hand tracking (e.g. mouse-only preview): poke presses then never count; rays still do.
    }
    b.onTriggerUp.add(() => {
      if (this.donePressPoke && this.lastPinchAt < this.donePressStart) return
      this.pressDone()
    })
    this.card.enabled = false
  }

  private buildHint(): void {
    this.hint = obj(this.matRoot, "FP_MistakeHint", HINT_POS)
    this.hint.createComponent("Component.Canvas")
    const plate = this.hint.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    plate.size = new vec2(CARD_W, CARD_H)
    plate.cornerRadius = 1.2
    plate.backgroundColor = PLATE_WARN
    const t = obj(this.hint, "FP_MistakeText", new vec3(0, 0, 0.6))
    this.hintText = txt(t, "", 90, CARD_W - 2, 4, AMBER, 700)
    this.hint.enabled = false
  }

  private buildCompletion(): void {
    this.completeCard = obj(this.matRoot, "FP_CompletionCard", CARD_POS.add(new vec3(0, 1, 0)))
    this.completeCard.createComponent("Component.Canvas")
    const plate = this.completeCard.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    plate.size = new vec2(CARD_W, 13)
    plate.cornerRadius = 1.5
    plate.backgroundColor = PLATE
    txt(obj(this.completeCard, "FP_CompleteTitle", new vec3(0, 2.5, 0.6)), "Table assembled", 130, CARD_W - 2, 4,
      WHITE, 700)
    this.completeTime = txt(obj(this.completeCard, "FP_CompleteTime", new vec3(0, -2.8, 0.6)), "Total time 00:00",
      100, CARD_W - 2, 3, DIM_CYAN, 600)
    this.completeCard.enabled = false
  }

  // ─── Interaction wiring ─────────────────────────────────────────────────

  private bindInteractions(): void {
    const ri = this.reticle.getComponent(Interactable.getTypeName()) as Interactable
    // Place on release so the pinch completes before the reticle hides.
    ri.onTriggerEnd.add(() => this.placeSurface())
    for (const p of this.parts) {
      p.manip.onManipulationStart.add(() => this.onGrab(p))
      p.manip.onManipulationEnd.add(() => this.onRelease(p))
    }
  }

  // ─── Flow ───────────────────────────────────────────────────────────────

  /** Place the work surface at the reticle (what a pinch on the reticle does). */
  placeSurface(): void {
    if (this.placed) return
    this.placed = true
    const pos = this.reticle.getTransform().getWorldPosition()
    const camPos = this.cam.getTransform().getWorldPosition()
    const to = new vec3(camPos.x - pos.x, 0, camPos.z - pos.z)
    const yaw = to.length > 0.001 ? Math.atan2(to.x, to.z) : 0
    const t = this.matRoot.getTransform()
    t.setWorldPosition(pos)
    t.setWorldRotation(quat.fromEulerAngles(0, yaw, 0))
    this.reticle.enabled = false
    this.matRoot.enabled = true
    this.card.enabled = true
    this.startTime = this.clock
    this.step = 0
    this.showStep()
  }

  /** The Done button: completes the current step with the next correct part. */
  pressDone(): void {
    if (!this.placed || this.step >= STEPS.length) return
    // One press = one step: ignore repeats inside the cooldown and while the previous part is
    // still flying in (its step has not advanced, so a second press would place another part).
    if (this.committing || this.clock - this.lastDoneAt < DONE_COOLDOWN_S) return
    this.lastDoneAt = this.clock
    const s = STEPS[this.step]
    const part = this.parts.find((p) => !p.placed && p.type === s.type && !p.held) ??
      this.parts.find((p) => !p.placed && p.type === s.type)
    if (!part) return
    this.commitPart(part, true)
  }

  private onGrab(p: Part): void {
    p.held = true
    if (!this.placed || p.placed || this.step >= STEPS.length) return
    const expected = STEPS[this.step].type
    if (p.type !== expected) {
      this.wrongHeld = p
      this.showMistake(p.type, expected)
    } else this.hideMistake()
  }

  private onRelease(p: Part): void {
    p.held = false
    if (this.wrongHeld === p) this.wrongHeld = null
    if (p.placed) return
    if (this.placed && this.step < STEPS.length && p.type === STEPS[this.step].type) {
      const ghostW = this.ghosts[this.step].getTransform().getWorldPosition()
      // View-aligned snap: a far-field ray (and the preview mouse) moves the part well across
      // the view but poorly in depth, so the part must line up with the ghost as seen from the
      // eye (SNAP_CM off the eye->part ray): held anywhere in front of the ghost, or up to
      // SNAP_DEPTH_CM past it. Releasing it "over" the ghost is what the user sees as a drop.
      const pw = p.so.getTransform().getWorldPosition()
      const ray = pw.sub(this.cam.getTransform().getWorldPosition()).normalize()
      const off = ghostW.sub(pw)
      const along = off.dot(ray)
      const perp = off.sub(ray.uniformScale(along)).length
      // along > 0: the part is between the eye and the ghost (held up in front of it).
      if (perp <= SNAP_CM && along >= -SNAP_DEPTH_CM) {
        this.commitPart(p, false)
        return
      }
    }
    this.returnToSlot(p)
  }

  /** Test/debug hook: simulate grabbing a part by name ("leg1", "shelf", ...). */
  simulateGrab(name: string): boolean {
    const p = this.parts.find((x) => x.name === name)
    if (!p) return false
    this.onGrab(p)
    return true
  }

  /** Test/debug hook: release a part; atGhost=true drops it onto the current ghost. */
  simulateRelease(name: string, atGhost: boolean): boolean {
    const p = this.parts.find((x) => x.name === name)
    if (!p) return false
    if (atGhost && this.step < STEPS.length) {
      p.so.getTransform().setWorldPosition(this.ghosts[this.step].getTransform().getWorldPosition())
    }
    this.onRelease(p)
    return true
  }

  private commitPart(p: Part, animate: boolean): void {
    const s = STEPS[this.step]
    const stepIndex = this.step
    p.placed = true
    p.interactable.enabled = false
    p.manip.enabled = false
    // Placed parts are not interactive: drop the collider so it never blocks a grab of a part
    // still in the rack behind the table.
    p.collider.enabled = false
    p.so.setParentPreserveWorldTransform(this.buildRoot)
    if (p.type === "bolts") {
      // Swap bolt layout: lying in the tray -> vertical through the shelf corners.
      p.visuals[0].mesh = partGeo("bolts", METAL, BOLT_BUILD, Q0).mesh()
    }
    this.hideMistake()
    this.committing = true
    const finish = () => {
      this.committing = false
      // The cooldown restarts when the step actually advances, so a repeat press that lands just
      // after the fly-in (slow frames) is still ignored.
      this.lastDoneAt = this.clock
      this.advance(stepIndex, s)
    }
    if (animate) {
      const t = p.so.getTransform()
      this.tweens.push({so: p.so, fromP: t.getLocalPosition(), toP: s.pos, fromR: t.getLocalRotation(),
        toR: s.rot, t: 0, dur: 0.45, done: finish})
    } else {
      p.so.getTransform().setLocalPosition(s.pos)
      p.so.getTransform().setLocalRotation(s.rot)
      finish()
    }
    // The arrow hides at once; the ghost fades out (update) while the part flies in.
    this.arrow.enabled = false
  }

  private advance(stepIndex: number, s: StepDef): void {
    // Spatial click at the target.
    this.clickEmitter.getTransform().setLocalPosition(s.pos)
    this.clickAudio.play(1)
    this.clickCount++
    this.lastClickStep = stepIndex
    // Subtle pop on the part that just snapped in.
    const placed = this.parts.find((p) => p.placed && p.so.getTransform().getLocalPosition().distance(s.pos) < 0.01)
    if (placed) this.pops.push({so: placed.so, t: 0})
    this.step = stepIndex + 1
    if (this.step >= STEPS.length) this.complete()
    else this.showStep()
  }

  private showStep(): void {
    const s = STEPS[this.step]
    this.counterText.text = `Step ${this.step + 1}/${STEPS.length}`
    this.instructionText.text = s.text
    // The new ghost fades in (update); any previous one keeps fading out.
    const g = this.ghosts[this.step]
    g.enabled = true
    this.ghostAlpha[this.step] = 0
    this.ghostShownAt = this.clock
    this.rebuildArrow()
  }

  private rebuildArrow(): void {
    const s = STEPS[this.step]
    const part = this.parts.find((p) => !p.placed && p.type === s.type)
    if (!part) {
      this.arrow.enabled = false
      return
    }
    const inv = this.matRoot.getTransform().getInvertedWorldTransform()
    const a = inv.multiplyPoint(part.so.getTransform().getWorldPosition())
    const b = inv.multiplyPoint(this.ghosts[this.step].getTransform().getWorldPosition())
    // Start just above the slot, end just above the ghost, arc up between them.
    // Legs stand upright in the rack: start on the leg's user-facing side so the arc stays in view.
    const p0 = a.add(part.type === "leg" ? new vec3(0, 4, LEG.w / 2 + 2) : new vec3(0, 6, 0))
    const p2 = b.add(new vec3(0, s.type === "leg" ? LEG.h / 2 + 4 : 5, 0))
    // Arc up, and bow sideways (to the user's left) so the path still reads when the part
    // travels toward the user (e.g. rack at the back -> a front leg corner).
    const flat = new vec3(p2.x - p0.x, 0, p2.z - p0.z)
    let side = flat.length > 0.01 ? new vec3(-flat.z, 0, flat.x).normalize() : new vec3(-1, 0, 0)
    if (side.x > 0) side = side.uniformScale(-1)
    const lift = part.type === "leg" ? 8 : 22
    const p1 = p0.add(p2).uniformScale(0.5).add(new vec3(0, lift, 0)).add(side.uniformScale(12))
    const pts: vec3[] = []
    const N = 20
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const u = 1 - t
      pts.push(p0.uniformScale(u * u).add(p1.uniformScale(2 * u * t)).add(p2.uniformScale(t * t)))
    }
    const headLen = 4
    const end = pts[pts.length - 1]
    const dir = end.sub(pts[pts.length - 2]).normalize()
    const base = end.sub(dir.uniformScale(headLen))
    pts[pts.length - 1] = base
    const g = new Geo()
    g.tube(pts, 0.35, CYAN)
    g.cone(base, end, 1.4, CYAN)
    this.arrowVisual.mesh = g.mesh()
    this.arrowAlpha = 0
    this.arrowMat.mainPass.baseColor = new vec4(0, 0, 0, 1)
    this.arrow.enabled = true
  }

  private returnToSlot(p: Part): void {
    p.so.setParentPreserveWorldTransform(this.tray)
    const t = p.so.getTransform()
    this.tweens.push({so: p.so, fromP: t.getLocalPosition(), toP: p.slotPos, fromR: t.getLocalRotation(),
      toR: p.slotRot, t: 0, dur: 0.35})
  }

  private showMistake(got: PartType, want: PartType): void {
    const gotS = NAME_OF[got]
    const wantS = NAME_OF[want]
    this.hintText.text = `That's ${gotS}. Grab ${wantS}.`
    this.hint.enabled = true
    this.hintUntil = this.clock + HINT_SECONDS
    this.errorAudio.play(1)
    this.flashPart = this.parts.find((p) => !p.placed && p.type === want) ?? null
  }

  private hideMistake(): void {
    this.hint.enabled = false
    this.hintUntil = -1
    this.setFlash(false)
    this.flashPart = null
  }

  private setFlash(on: boolean): void {
    if (!this.flashPart) return
    for (const v of this.flashPart.visuals) v.mainMaterial = on ? this.ghostMat : PART_MAT
  }

  private complete(): void {
    this.endTime = this.clock
    this.arrow.enabled = false   // ghosts fade out in update
    this.tray.enabled = false
    this.card.enabled = false
    this.hint.enabled = false
    this.completeTime.text = `Total time ${fmtTime(this.endTime - this.startTime)}`
    this.completeCard.enabled = true
  }

  // ─── Per-frame ──────────────────────────────────────────────────────────

  private update(dt: number): void {
    this.clock += dt

    if (!this.placed) this.updateReticle()

    // Tweens (Done-button fly-in, return to slot).
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i]
      tw.t = Math.min(1, tw.t + dt / tw.dur)
      const e = 1 - Math.pow(1 - tw.t, 3)
      const tr = tw.so.getTransform()
      tr.setLocalPosition(vec3.lerp(tw.fromP, tw.toP, e))
      tr.setLocalRotation(quat.slerp(tw.fromR, tw.toR, e))
      if (tw.t >= 1) {
        this.tweens.splice(i, 1)
        if (tw.done) tw.done()
      }
    }

    // Ghosts: the current one fades in and pulses (1.2 s period); finished ones fade out.
    const wave = 0.5 + 0.5 * Math.sin((this.clock / GHOST_PERIOD) * Math.PI * 2)
    const cur = this.placed && this.step < STEPS.length ? this.step : -1
    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i]
      if (!g.enabled) continue
      const target = i === cur ? 1 : 0
      const a = this.ghostAlpha[i] + Math.sign(target - this.ghostAlpha[i]) * dt / GHOST_FADE_S
      this.ghostAlpha[i] = Math.min(1, Math.max(0, a))
      if (target === 0 && this.ghostAlpha[i] <= 0) {
        g.enabled = false
        continue
      }
      const e = this.ghostAlpha[i] * this.ghostAlpha[i] * (3 - 2 * this.ghostAlpha[i])
      const k = e * (0.35 + 0.65 * wave)
      this.ghostMats[i].mainPass.baseColor = new vec4(k, k, k, 1)
      if (i === cur) {
        this.ghostScale = 1.0 + 0.03 * wave
        g.getTransform().setLocalScale(vec3.one().uniformScale(this.ghostScale))
      }
    }

    // Arrow fades in with each new step.
    if (this.arrow.enabled && this.arrowAlpha < 1) {
      this.arrowAlpha = Math.min(1, this.arrowAlpha + dt / ARROW_FADE_S)
      const k = this.arrowAlpha * this.arrowAlpha * (3 - 2 * this.arrowAlpha)
      this.arrowMat.mainPass.baseColor = new vec4(k, k, k, 1)
    }

    // Snap pop: a quick 7% swell and settle on the part that just clicked in.
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]
      p.t = Math.min(1, p.t + dt / POP_S)
      const s = 1 + POP_AMOUNT * Math.sin(p.t * Math.PI) * (1 - p.t * 0.5)
      p.so.getTransform().setLocalScale(vec3.one().uniformScale(p.t >= 1 ? 1 : s))
      if (p.t >= 1) this.pops.splice(i, 1)
    }

    // Mistake hint timeout + correct-part flash.
    if (this.hintUntil > 0) {
      if (this.clock >= this.hintUntil && !this.wrongHeld) this.hideMistake()
      else this.setFlash(Math.floor(this.clock / 0.25) % 2 === 0)
    }
  }

  private updateReticle(): void {
    const ct = this.cam.getTransform()
    const o = ct.getWorldPosition()
    const fwd = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const planeY = -SURFACE_DROP_CM
    let hit: vec3
    const flat = new vec3(fwd.x, 0, fwd.z)
    const flatDir = flat.length > 0.001 ? flat.normalize() : new vec3(0, 0, -1)
    if (fwd.y < -0.05) {
      const t = (planeY - o.y) / fwd.y
      hit = o.add(fwd.uniformScale(t))
    } else {
      hit = o.add(flatDir.uniformScale(PLACE_DEFAULT_DIST))
    }
    // Clamp horizontal distance so the mat lands within reach.
    const h = new vec3(hit.x - o.x, 0, hit.z - o.z)
    const dist = Math.min(PLACE_MAX_DIST, Math.max(PLACE_MIN_DIST, h.length))
    const hd = h.length > 0.001 ? h.normalize() : flatDir
    const pos = new vec3(o.x + hd.x * dist, planeY, o.z + hd.z * dist)
    const rt = this.reticle.getTransform()
    rt.setWorldPosition(pos)
    rt.setWorldRotation(quat.fromEulerAngles(0, Math.atan2(o.x - pos.x, o.z - pos.z), 0))
  }

  // ─── Test hooks ─────────────────────────────────────────────────────────

  getState(): FlatpackState {
    const cur = this.step < STEPS.length ? STEPS[this.step] : null
    const instr = this.instructionText ? this.instructionText.text : ""
    return {
      placed: this.placed,
      step: this.step,
      totalSteps: STEPS.length,
      complete: this.placed && this.step >= STEPS.length,
      counterText: this.counterText.text,
      instructionText: instr,
      instructionWords: instr.trim().length ? instr.trim().split(/\s+/).length : 0,
      ghostVisible: !!cur && this.placed && this.ghosts[this.step].isEnabledInHierarchy,
      ghostType: cur ? cur.type : "",
      ghostPulseScale: this.ghostScale,
      arrowVisible: this.arrow.isEnabledInHierarchy,
      trayVisible: this.tray.isEnabledInHierarchy,
      reticleVisible: this.reticle.isEnabledInHierarchy,
      mistakeVisible: this.hint.isEnabledInHierarchy,
      mistakeText: this.hintText.text,
      flashingPart: this.flashPart ? this.flashPart.name : "",
      clickCount: this.clickCount,
      lastClickStep: this.lastClickStep,
      completionVisible: this.completeCard.isEnabledInHierarchy,
      completionText: this.completeCard.isEnabledInHierarchy ? "Table assembled" : "",
      totalTimeText: this.completeTime.text,
      placedParts: this.parts.filter((p) => p.placed).map((p) => p.name),
    }
  }

  /** World pose helpers for tests. */
  getGhostWorldPosition(): vec3 {
    return this.step < STEPS.length ? this.ghosts[this.step].getTransform().getWorldPosition() : vec3.zero()
  }

  getTargetWorldPosition(stepIndex: number): vec3 {
    return this.buildRoot.getTransform().getWorldTransform().multiplyPoint(STEPS[stepIndex].pos)
  }

  getPartWorldPosition(name: string): vec3 {
    const p = this.parts.find((x) => x.name === name)
    return p ? p.so.getTransform().getWorldPosition() : vec3.zero()
  }

  getMatWorldPosition(): vec3 {
    return this.matRoot.getTransform().getWorldPosition()
  }

  getTrayWorldPosition(): vec3 {
    return this.tray.getTransform().getWorldPosition()
  }

  /** Tray position in the mat's frame: x < 0 means left of the mat centre as seen by the user. */
  getTrayInMatFrame(): vec3 {
    return this.matRoot.getTransform().getInvertedWorldTransform().multiplyPoint(this.getTrayWorldPosition())
  }


  getCameraWorldPosition(): vec3 {
    return this.cam.getTransform().getWorldPosition()
  }

  /** Build position in the mat's frame (x < 0 is the user's left). */
  getBuildInMatFrame(): vec3 {
    return this.matRoot.getTransform().getInvertedWorldTransform()
      .multiplyPoint(this.buildRoot.getTransform().getWorldPosition())
  }

  /**
   * World-space bounding-box corners of the finished table (every ghost sits at a final part
   * pose) and of every part still in the tray: what must fit in one field of view.
   */
  getLayoutPoints(): vec3[] {
    const out: vec3[] = []
    const corners = (rmv: RenderMeshVisual) => {
      const m = rmv.getTransform().getWorldTransform()
      const lo = rmv.mesh.aabbMin, hi = rmv.mesh.aabbMax
      for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) for (const z of [lo.z, hi.z]) {
        out.push(m.multiplyPoint(new vec3(x, y, z)))
      }
    }
    for (const g of this.ghosts) corners(g.getComponent("Component.RenderMeshVisual") as RenderMeshVisual)
    for (const p of this.parts) if (!p.placed) p.visuals.forEach(corners)
    return out
  }
}
