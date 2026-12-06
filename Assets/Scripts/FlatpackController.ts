// FLATPACK by FRONTIERA: AR flat-pack assembly guide for Specs.
//
// One controller builds the whole experience at runtime from procedural meshes at real scale (cm):
//   splash + flat-pack box on the floor -> pinch the box label (scan stand-in) or "Choose what to
//   build" -> parts fly out of the box and lay out on the floor with letter tags ("What's in the
//   box") -> guided steps (ghost at the target, arrow from the lettered part, short card + Done)
//   -> assembled piece + completion card -> "Build another".
//
// Stand-in (per the design brief): a real version would scan the code on a real box and recognise
// real parts. Here the box and parts are virtual; pinching the label counts as a scan.
//
// Products are data (ProductDef): part kinds with letters and quantities, floor layout slots,
// and steps with target poses. One step engine runs all of them.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {TargetingMode} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {InteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {HandInputData} from "InteractionKit.lspkg/Providers/HandInputData/HandInputData"
import {InteractableManipulation} from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {System3} from "UIKit.lspkg/Scripts/Themes/System-3.0/System3"
import {ThemeService} from "UIKit.lspkg/Scripts/Themes/ThemeService"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"

// Vertex-coloured unlit material: shading and wood grain are baked into vertex colours.
const PART_MAT = requireAsset("../Materials/PartVC.mat") as Material
const GLOW_MAT = requireAsset("../Materials/GhostGlow.mat") as Material
const CLICK_SFX = requireAsset("../Audio/click.wav") as AudioTrackAsset
const ERROR_SFX = requireAsset("../Audio/error.wav") as AudioTrackAsset
const CHIME_SFX = requireAsset("../Audio/chime.wav") as AudioTrackAsset
// Unlit + base texture (the FRONTIERA logo), alpha blended.
const LOGO_MAT = requireAsset("../Materials/LogoMat.mat") as Material
const LOGO_TEX = requireAsset("../Brand/frontiera-logo-glow.png") as Texture
const LOGO_ASPECT = 1380 / 345

// ─── Floor + work area ──────────────────────────────────────────────────────
// The box and the work area sit on the real floor (World Query hit test along the gaze line to
// the work area; FLOOR_FALLBACK below the eyes when nothing is hit). Area frame: origin on the
// floor at the work area centre, +Z toward the user, +X the user's right.
const FLOOR_FALLBACK = 160
const AREA_DIST = 120            // horizontal eye -> work area centre: build + layout fit one view
const BOX_POS = new vec3(0, 0, -6)
const BOX_W = 56
const BOX_H = 9
const BOX_D = 46
const SPLASH_POS = new vec3(0, 58, -40)

// ─── Follow card (step / inventory / completion) ────────────────────────────
// Rides at the top of the view (~1 m out) and glides after the head with a dead zone, so it never
// covers the work and never competes with it for the field of view.
const HUD_DIST = 100
const HUD_PITCH_DEG = 15.5
const HUD_DEADZONE_DEG = 4
const HUD_RATE = 4
const CARD_W = 28
const CARD_H = 11
const BTN_D = 7
const FOOTER_W = CARD_W - 7      // step card footer text (left-aligned, after the tool icon)
const PC_W = 42                  // product card
const PC_H = 19
const PC_LIFT = -22              // the step HUD rides ~15° above gaze; the product card sits near the view centre
const PC_TEXT_X = 5.5
const PC_TEXT_W = 26
const PC_MODEL_CM = 13           // the finished piece fits this size on the card
const PC_MODEL_H_CM = 9.5        // ...and never taller than this, so tall pieces stay on the card
const PC_SPIN_DEG_S = 28

// ─── Work zone fit (SPECS display ~32° × 37°) ───────────────────────────────
// When the parts come out of the box (and again on Start if the head moved), the build spot and
// the parts row are laid on the floor straight ahead of the user (yaw only), at the nearest
// distance where everything stays inside the display: the build volume anywhere in it, the parts
// below the step card that rides at the top of the view.
const FIT_HX = 15.5
const FIT_YLO = -17          // 1° clear of the display bottom (-18.5°)
const FIT_YHI_PARTS = 11
const FIT_YHI_BUILD = 17.5
const WORK_MIN_CM = 90
const WORK_MAX_CM = 420
const PEG_LAYOUT_SCALE = 1.5     // screws / bolts / dowels lie a little larger on their tray, for readability
const TURN_DEG_S = 10            // completion turntable
const TURN_START_DEG = 30        // 3/4 view

const SNAP_CM = 15               // max offset from the eye->part ray to the ghost to snap in
const SNAP_DEPTH_CM = 45         // how far BEYOND the ghost (along the ray) still counts
const GHOST_PERIOD = 1.2
const HINT_SECONDS = 2.0
const TAP_MOVE_CM = 6            // a release this close to where the pinch started is a tap
const TAP_MAX_S = 0.45          // a pinch released this quickly is a tap, wherever the hand ray dragged the part
const FLY_PART_S = 0.6           // tap / Done: the part flies along the arrow into its slot
const HOVER_TINT = new vec3(0.14, 0.32, 0.4)  // added to the part's base colour while targeted
const DONE_COOLDOWN_S = 0.4      // a second Done press inside this window is ignored
const SCAN_S = 0.9
const FLY_S = 0.65
const FLY_STAGGER_S = 0.09

// ─── Palette (additive display: black is transparent; keep everything light) ─
const OAK = new vec4(0.93, 0.78, 0.56, 1)
const BIRCH = new vec4(0.97, 0.89, 0.75, 1)
const MATTE_WHITE = new vec4(0.93, 0.93, 0.91, 1)
const STEEL = new vec4(0.82, 0.84, 0.88, 1)
const CARDBOARD = new vec4(0.80, 0.64, 0.44, 1)
const TAPE = new vec4(0.70, 0.55, 0.37, 1)
const LABEL_WHITE = new vec4(0.97, 0.97, 0.95, 1)
const INK = new vec4(0.08, 0.08, 0.09, 1)
const CYAN = new vec4(0.25, 0.9, 1.0, 1)
const EDGE = new vec4(0.2, 0.72, 0.88, 1)
const GHOST_FILL = new vec4(0.06, 0.24, 0.30, 1)
const TRAY_FILL = new vec4(0.30, 0.34, 0.36, 1)   // light tray under a hardware pack
const WHITE = new vec4(1, 1, 1, 1)
const DIM_CYAN = new vec4(0.55, 0.95, 1, 1)
const AMBER = new vec4(1, 0.72, 0.25, 1)
const PLATE = new vec4(0.10, 0.16, 0.19, 1)
const PLATE_WARN = new vec4(0.22, 0.13, 0.04, 1)
const GHOST_FADE_S = 0.35
const ARROW_FADE_S = 0.3
const ARROW_LIFT = 7             // arrow arc height above the straight line (cm): short, stays in view
const POP_S = 0.28
const POP_AMOUNT = 0.07
const LIGHT_DIR = new vec3(0.35, 1, 0.55).normalize()

const Q0 = quat.quatIdentity()
const deg = (d: number) => d * Math.PI / 180
const RX = (d: number) => quat.angleAxis(deg(d), new vec3(1, 0, 0))
const RY = (d: number) => quat.angleAxis(deg(d), new vec3(0, 1, 0))
const RZ = (d: number) => quat.angleAxis(deg(d), new vec3(0, 0, 1))

// ─── Product data ───────────────────────────────────────────────────────────
// All sizes are real centimetres (world units). The product card's W × D × H is measured from the
// assembled geometry, so it always matches what the user builds.

type Shape = "box" | "cyl" | "frame" | "pegs"

interface Pegs {
  r: number
  len: number
  head: boolean
  build: vec3[]          // peg centres in the assembled pose (pack-local)
  buildRot: quat
  layout: vec3[]         // peg centres lying in the layout (pack-local)
  layoutRot: quat
}

/** A round detail on a part's surface (part-local): a pre-drilled hole or a cam-lock disc. */
interface Dot {
  pos: vec3              // on the surface
  n: vec3                // surface normal
  r: number
}

interface KindDef {
  letter: string
  qty: number            // items behind the tag ("B ×4"); a hardware pack counts its pieces
  shape: Shape
  dims: vec3             // box: size; cyl: (2r, h, 2r); frame: (outer, bar, outer)
  color: vec4
  pegs?: Pegs
  holes?: Dot[]          // pre-drilled holes, placed where the next part goes
  cams?: Dot[]           // cam-lock discs (steel, with a slot)
  stud?: number          // threaded steel stud out of the part's -Y end (leg screws), length cm
}

interface SlotDef {
  name: string           // part name (tests address parts by it)
  letter: string
  pos: vec3              // area frame, lying on the floor
  rot: quat
}

export type ToolId = "allen" | "screwdriver"
export const TOOL_NAMES: {[k in ToolId]: string} = {allen: "Allen key", screwdriver: "Screwdriver"}

interface StepDef {
  letter: string
  text: string           // <= 8 words
  pos: vec3              // build-local target
  rot: quat
  tool?: ToolId          // tool shown on the step card ("Allen key")
  tip?: string           // one short tip
}

export interface ToolDef {
  label: string          // "Allen key 4 mm"
  included: boolean
}

export interface ProductDef {
  id: string
  title: string          // "Side table"
  short: string          // "Table" (completion: "Table assembled")
  boxName: string        // printed on the box label
  material: string       // "Oak veneer"
  weightKg: number
  minutes: number        // assembly time, 1 person
  tools: ToolDef[]
  kinds: KindDef[]
  slots: SlotDef[]
  tags: {letter: string, pos: vec3}[]
  steps: StepDef[]
  buildPos: vec3         // area frame
  footprint: vec2
  flipHeight: number     // > 0: built upside down, flipped upright when complete
}

const UP = new vec3(0, 1, 0)
const HOLE_R = 0.55
const quad4 = (x: number, z: number) => [new vec3(-x, 0, -z), new vec3(x, 0, -z), new vec3(-x, 0, z), new vec3(x, 0, z)]

// Side table: 45 × 45 × 50 cm. 45 cm top (2.5 thick), four 4 × 4 × 47.5 legs, a shelf, four bolts.
// Built upside down on its top, then turned over.
const T_TOP = new vec3(45, 2.5, 45)
const T_LEG = new vec3(4, 47.5, 4)
const T_SHELF = new vec3(35, 1.5, 35)
const T_INSET = 18.5                     // leg centre 4 cm in from each edge
const T_SHELF_Y = T_TOP.y + 30
const T_BOLT = 16.5
const TABLE: ProductDef = {
  id: "table", title: "Side table", short: "Table", boxName: "SIDE TABLE",
  material: "Oak veneer", weightKg: 6.5, minutes: 15,
  tools: [{label: "Allen key 4 mm", included: true}],
  kinds: [
    {letter: "A", qty: 1, shape: "box", dims: T_TOP, color: OAK,
      holes: quad4(T_INSET, T_INSET).map((p) => ({pos: p.add(new vec3(0, T_TOP.y / 2, 0)), n: UP, r: HOLE_R}))},
    {letter: "B", qty: 4, shape: "box", dims: T_LEG, color: OAK, stud: 1.6},
    {letter: "C", qty: 1, shape: "box", dims: T_SHELF, color: OAK,
      holes: quad4(T_BOLT, T_BOLT).map((p) => ({pos: p.add(new vec3(0, T_SHELF.y / 2, 0)), n: UP, r: 0.45}))},
    {letter: "D", qty: 4, shape: "pegs", dims: new vec3(34, 7, 34), color: STEEL, pegs: {
      r: 0.5, len: 6, head: true,
      build: quad4(T_BOLT, T_BOLT),
      buildRot: Q0,
      layout: [new vec3(-4.5, 0, 0), new vec3(-1.5, 0, 0), new vec3(1.5, 0, 0), new vec3(4.5, 0, 0)],
      layoutRot: RX(90)}},
  ],
  // Build spot (area origin) in the middle, nearest the user. Panels on its left: tabletop A,
  // shelf C in front of it. Legs B (pointing away) and bolts D on their tray on its right.
  // Each letter tag lies just behind its group.
  slots: [
    {name: "top", letter: "A", pos: new vec3(-49, T_TOP.y / 2, -34), rot: Q0},
    {name: "leg1", letter: "B", pos: new vec3(31, 2, -12), rot: RX(90)},
    {name: "leg2", letter: "B", pos: new vec3(37, 2, -12), rot: RX(90)},
    {name: "leg3", letter: "B", pos: new vec3(43, 2, -12), rot: RX(90)},
    {name: "leg4", letter: "B", pos: new vec3(49, 2, -12), rot: RX(90)},
    {name: "shelf", letter: "C", pos: new vec3(-44, 0.75, 14), rot: Q0},
    {name: "bolts", letter: "D", pos: new vec3(40, 0.9, 24), rot: Q0},
  ],
  tags: [
    {letter: "A", pos: new vec3(-49, 2.5, -62)},
    {letter: "B", pos: new vec3(40, 2.5, -40)},
    {letter: "C", pos: new vec3(-44, 2.5, -8)},
    {letter: "D", pos: new vec3(40, 2.5, 15)},
  ],
  steps: [
    {letter: "A", text: "Lay tabletop A face down", pos: new vec3(0, T_TOP.y / 2, 0), rot: Q0,
      tip: "Holes face up"},
    {letter: "B", text: "Screw leg B into a corner", pos: new vec3(-T_INSET, T_TOP.y + T_LEG.y / 2, -T_INSET), rot: Q0,
      tip: "By hand. Don't fully tighten yet"},
    {letter: "B", text: "Add second leg B", pos: new vec3(T_INSET, T_TOP.y + T_LEG.y / 2, -T_INSET), rot: Q0},
    {letter: "B", text: "Add third leg B", pos: new vec3(-T_INSET, T_TOP.y + T_LEG.y / 2, T_INSET), rot: Q0},
    {letter: "B", text: "Add last leg B", pos: new vec3(T_INSET, T_TOP.y + T_LEG.y / 2, T_INSET), rot: Q0},
    {letter: "C", text: "Slide shelf C onto the legs", pos: new vec3(0, T_SHELF_Y, 0), rot: Q0},
    {letter: "D", text: "Fix shelf C with bolts D", pos: new vec3(0, T_SHELF_Y + 1, 0), rot: Q0,
      tool: "allen", tip: "Then tighten all legs"},
  ],
  buildPos: new vec3(0, 0, 0),
  footprint: new vec2(T_TOP.x, T_TOP.z),
  flipHeight: T_TOP.y + T_LEG.y,
}

// Stool: seat Ø 34 cm (3 thick), four 4 × 4 × 42 legs (45 cm high), a square footrest.
const S_SEAT_R = 17
const S_SEAT_T = 3
const S_LEG = new vec3(4, 42, 4)
const S_INSET = 9.5
const STOOL: ProductDef = {
  id: "stool", title: "Stool", short: "Stool", boxName: "STOOL",
  material: "Solid birch", weightKg: 3.2, minutes: 10,
  tools: [{label: "Allen key 4 mm", included: true}],
  kinds: [
    {letter: "A", qty: 1, shape: "cyl", dims: new vec3(S_SEAT_R * 2, S_SEAT_T, S_SEAT_R * 2), color: BIRCH,
      holes: quad4(S_INSET, S_INSET).map((p) => ({pos: p.add(new vec3(0, S_SEAT_T / 2, 0)), n: UP, r: HOLE_R}))},
    {letter: "B", qty: 4, shape: "box", dims: S_LEG, color: BIRCH, stud: 1.6},
    {letter: "C", qty: 1, shape: "frame", dims: new vec3(S_INSET * 2 + 2, 2, S_INSET * 2 + 2), color: MATTE_WHITE},
  ],
  // Build spot in the middle, nearest the user: seat A and footrest C on its left, legs B
  // (pointing away) on its right. Letter tags just behind each group.
  slots: [
    {name: "seat", letter: "A", pos: new vec3(-38, 1.5, -22), rot: Q0},
    {name: "leg1", letter: "B", pos: new vec3(24, 2, 6), rot: RX(90)},
    {name: "leg2", letter: "B", pos: new vec3(30, 2, 6), rot: RX(90)},
    {name: "leg3", letter: "B", pos: new vec3(36, 2, 6), rot: RX(90)},
    {name: "leg4", letter: "B", pos: new vec3(42, 2, 6), rot: RX(90)},
    {name: "footrest", letter: "C", pos: new vec3(-38, 1, 16), rot: Q0},
  ],
  tags: [
    {letter: "A", pos: new vec3(-38, 2.5, -44)},
    {letter: "B", pos: new vec3(33, 2.5, -20)},
    {letter: "C", pos: new vec3(-38, 2.5, 0)},
  ],
  steps: [
    {letter: "A", text: "Lay seat A upside down", pos: new vec3(0, S_SEAT_T / 2, 0), rot: Q0, tip: "Holes face up"},
    {letter: "B", text: "Screw leg B into a corner", pos: new vec3(-S_INSET, S_SEAT_T + 21, -S_INSET), rot: Q0,
      tip: "By hand. Don't fully tighten yet"},
    {letter: "B", text: "Add second leg B", pos: new vec3(S_INSET, S_SEAT_T + 21, -S_INSET), rot: Q0},
    {letter: "B", text: "Add third leg B", pos: new vec3(-S_INSET, S_SEAT_T + 21, S_INSET), rot: Q0},
    {letter: "B", text: "Add last leg B", pos: new vec3(S_INSET, S_SEAT_T + 21, S_INSET), rot: Q0},
    {letter: "C", text: "Fit footrest C over legs", pos: new vec3(0, S_SEAT_T + 42 - 14, 0), rot: Q0,
      tool: "allen", tip: "Then tighten all legs"},
  ],
  buildPos: new vec3(0, 0, 0),
  footprint: new vec2(S_SEAT_R * 2, S_SEAT_R * 2),
  flipHeight: S_SEAT_T + S_LEG.y,
}

// Small bookshelf: 60 W × 25 D × 90 H; two matte white side panels, three birch shelves held on
// dowels, cam locks under the shelf ends.
const B_H = 90
const B_W = 60
const B_D = 25
const B_T = 1.8
const B_SIDE = new vec3(B_T, B_H, B_D)
const B_SHELF = new vec3(B_W - 2 * B_T, B_T, B_D)
const B_SHELF_Y = [5, 45, B_H - B_T / 2]
const B_SIDE_X = B_W / 2 - B_T / 2
const B_DOWEL_Z = 8
const PANEL_FLAT = RY(90).multiply(RZ(90))
const sideHoles = (): Dot[] => B_SHELF_Y.flatMap((y) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
  ({pos: new vec3(sx * B_T / 2, y - B_H / 2, sz * B_DOWEL_Z), n: new vec3(sx, 0, 0), r: 0.45}))))
const BOOKSHELF: ProductDef = {
  id: "shelf", title: "Bookshelf", short: "Bookshelf", boxName: "BOOKSHELF",
  material: "Birch & white", weightKg: 11, minutes: 20,
  tools: [{label: "Screwdriver", included: false}],
  kinds: [
    {letter: "A", qty: 2, shape: "box", dims: B_SIDE, color: MATTE_WHITE, holes: sideHoles()},
    {letter: "B", qty: 3, shape: "box", dims: B_SHELF, color: BIRCH,
      holes: [-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
        ({pos: new vec3(sx * B_SHELF.x / 2, 0, sz * B_DOWEL_Z), n: new vec3(sx, 0, 0), r: 0.45}))),
      cams: [-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
        ({pos: new vec3(sx * (B_SHELF.x / 2 - 3.5), B_T / 2, sz * B_DOWEL_Z), n: UP, r: 0.9})))},
    {letter: "C", qty: 6, shape: "pegs", dims: new vec3(3, B_H - 4, 2 * B_DOWEL_Z + 2), color: BIRCH, pegs: {
      r: 0.4, len: 3, head: false,
      build: B_SHELF_Y.flatMap((y) => [new vec3(0, y - B_H / 2, -B_DOWEL_Z), new vec3(0, y - B_H / 2, B_DOWEL_Z)]),
      buildRot: RZ(90),
      layout: [-5, -3, -1, 1, 3, 5].map((x) => new vec3(x, 0, 0)),
      layoutRot: RX(90)}},
  ],
  // Symmetric: build spot in the middle, nearest the user, with nothing behind it. A side panel A
  // (pointing away) on each side; behind them two shelves B on the left (the far one is used first,
  // for the bottom shelf, so every arrow stays short and low), one shelf B and the
  // dowels C on their tray on the right. Nothing overlaps, so every part's centre is in plain sight.
  slots: [
    {name: "side1", letter: "A", pos: new vec3(-44, 0.9, -10), rot: PANEL_FLAT},
    {name: "side2", letter: "A", pos: new vec3(44, 0.9, -10), rot: PANEL_FLAT},
    {name: "shelf1", letter: "B", pos: new vec3(-44, 0.9, -158), rot: RY(90)},
    {name: "shelf2", letter: "B", pos: new vec3(44, 0.9, -90), rot: RY(90)},
    {name: "shelf3", letter: "B", pos: new vec3(-44, 0.9, -90), rot: RY(90)},
    {name: "dowels", letter: "C", pos: new vec3(44, 0.4, -132), rot: Q0},
  ],
  tags: [
    {letter: "A", pos: new vec3(-44, 2.5, -58.5)},
    {letter: "B", pos: new vec3(-44, 2.5, -124)},
    {letter: "C", pos: new vec3(44, 2.5, -123)},
  ],
  steps: [
    {letter: "A", text: "Stand side panel A up", pos: new vec3(-B_SIDE_X, B_H / 2, 0), rot: Q0},
    {letter: "C", text: "Push dowels C into panel A", pos: new vec3(-B_SIDE_X + 1.5, B_H / 2, 0), rot: Q0,
      tip: "Tap them in gently"},
    {letter: "B", text: "Add bottom shelf B", pos: new vec3(0, B_SHELF_Y[0], 0), rot: Q0,
      tip: "Cam locks face up"},
    {letter: "B", text: "Add middle shelf B", pos: new vec3(0, B_SHELF_Y[1], 0), rot: Q0},
    {letter: "B", text: "Add top shelf B", pos: new vec3(0, B_SHELF_Y[2], 0), rot: Q0},
    {letter: "A", text: "Close with side panel A", pos: new vec3(B_SIDE_X, B_H / 2, 0), rot: Q0,
      tool: "screwdriver", tip: "Then turn the cam locks"},
  ],
  buildPos: new vec3(0, 0, 0),
  footprint: new vec2(B_W, B_D),
  flipHeight: 0,
}

export const PRODUCTS: ProductDef[] = [TABLE, STOOL, BOOKSHELF]

/** Half extents of a hardware pack lying in the layout (pack-local, before PEG_LAYOUT_SCALE). */
function pegHalf(k: KindDef): vec3 {
  const pg = k.pegs as Pegs
  const xs = pg.layout.map((p) => Math.abs(p.x))
  return new vec3(Math.max(...xs) + pg.r + 1, pg.r + 1, pg.len / 2 + 1)
}

/**
 * Area-frame points that must stay in view while building: the build volume (footprint × height)
 * and every part lying in the layout plus its letter tag.
 */
export function workPoints(p: ProductDef): {build: vec3[], layout: vec3[]} {
  const h = productSize(p).y
  const build: vec3[] = []
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, h]) {
    build.push(p.buildPos.add(new vec3(x * p.footprint.x / 2, y, z * p.footprint.y / 2)))
  }
  const layout: vec3[] = []
  for (const sl of p.slots) {
    const k = p.kinds.find((kk) => kk.letter === sl.letter) as KindDef
    const half = k.pegs ? pegHalf(k).uniformScale(PEG_LAYOUT_SCALE) : k.dims.uniformScale(0.5)
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      layout.push(sl.pos.add(sl.rot.multiplyVec3(new vec3(x * half.x, y * half.y, z * half.z))))
    }
  }
  for (const t of p.tags) for (const x of [-1, 1]) for (const y of [-1, 1]) layout.push(t.pos.add(new vec3(x * 4, y * 2, 0)))
  return {build, layout}
}
const partCount = (p: ProductDef) => p.kinds.reduce((n, k) => n + k.qty, 0)

// ─── Procedural geometry ────────────────────────────────────────────────────

const hash = (i: number, s: number) => {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453
  return x - Math.floor(x)
}

class Geo {
  data: number[] = []
  idx: number[] = []
  count = 0

  private shade(c: vec4, n: vec3, flat: boolean): vec4 {
    if (flat) return c
    // Invariant under the completion flip (RX 180: y,z -> -y,-z), so a piece built upside down
    // is lit the same once it is turned onto its feet.
    const m = new vec3(n.x, Math.abs(n.y), Math.abs(n.z))
    const k = 0.62 + 0.38 * Math.max(0, m.dot(LIGHT_DIR))
    return new vec4(Math.min(1, c.x * k), Math.min(1, c.y * k), Math.min(1, c.z * k), c.w)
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

  /** Quad with the winding turned to face n (for generated geometry of any orientation). */
  quadOut(a: vec3, b: vec3, c: vec3, d: vec3, n: vec3, col: vec4, flat = false): void {
    if (b.sub(a).cross(c.sub(a)).dot(n) < 0) this.quad(a, d, c, b, n, col, flat)
    else this.quad(a, b, c, d, n, col, flat)
  }

  /** Flat disc on a surface (hole, cam lock), lifted a hair off it along n. */
  disc(c: vec3, n: vec3, r: number, col: vec4, seg = 12): void {
    const nn = n.normalize()
    const up = Math.abs(nn.y) > 0.9 ? new vec3(1, 0, 0) : new vec3(0, 1, 0)
    const u = nn.cross(up).normalize(), v = nn.cross(u).normalize()
    const o = c.add(nn.uniformScale(0.04))
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const p0 = o.add(u.uniformScale(Math.cos(a0) * r)).add(v.uniformScale(Math.sin(a0) * r))
      const p1 = o.add(u.uniformScale(Math.cos(a1) * r)).add(v.uniformScale(Math.sin(a1) * r))
      this.quadOut(o, p0, p1, p1, nn, col, true)
    }
  }

  // Wood board: faces split into strips along the longest axis with a subtle tint per strip
  // (grain); end grain slightly darker. Edges and corners are bevelled (a real board's eased edge).
  wood(c: vec3, s: vec3, col: vec4, seed: number): void {
    const axis = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2
    const h = [s.x / 2, s.y / 2, s.z / 2]
    const bv = Math.min(0.4, 0.3 * Math.min(h[0], h[1], h[2]))
    const unit = (i: number) => (i === 0 ? new vec3(1, 0, 0) : i === 1 ? new vec3(0, 1, 0) : new vec3(0, 0, 1))
    const edgeCol = new vec4(col.x * 0.985, col.y * 0.975, col.z * 0.96, col.w)
    // 12 bevelled edges.
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const k = 3 - i - j
        for (const si of [-1, 1]) {
          for (const sj of [-1, 1]) {
            const ei = unit(i).uniformScale(si), ej = unit(j).uniformScale(sj), ek = unit(k)
            const lo = ek.uniformScale(-(h[k] - bv)), hi = ek.uniformScale(h[k] - bv)
            const pi = ei.uniformScale(h[i]).add(ej.uniformScale(h[j] - bv))
            const pj = ei.uniformScale(h[i] - bv).add(ej.uniformScale(h[j]))
            this.quadOut(c.add(pi).add(lo), c.add(pi).add(hi), c.add(pj).add(hi), c.add(pj).add(lo),
              ei.add(ej).normalize(), edgeCol)
          }
        }
      }
    }
    // 8 corner facets.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const P = (dx: number, dy: number, dz: number) =>
        c.add(new vec3(sx * (h[0] - dx), sy * (h[1] - dy), sz * (h[2] - dz)))
      const a = P(0, bv, bv), b = P(bv, 0, bv), d = P(bv, bv, 0)
      this.quadOut(a, b, d, d, new vec3(sx, sy, sz).normalize(), edgeCol)
    }
    for (let f = 0; f < 3; f++) {
      for (const sign of [-1, 1]) {
        const n = unit(f).uniformScale(sign)
        const others = [0, 1, 2].filter((i) => i !== f)
        // u along the grain when the face contains it; v splits into strips.
        let ui = others[0], vi = others[1]
        if (others[1] === axis) [ui, vi] = [others[1], others[0]]
        const U = unit(ui).uniformScale(h[ui] - bv), V = unit(vi).uniformScale(h[vi] - bv)
        const base = c.add(n.uniformScale(h[f]))
        const endGrain = f === axis
        const strips = endGrain ? 1 : Math.max(2, Math.min(14, Math.round((2 * h[vi]) / 2.6)))
        for (let k = 0; k < strips; k++) {
          const v0 = -1 + (2 * k) / strips, v1 = -1 + (2 * (k + 1)) / strips
          const r = hash(k + f * 31 + (sign > 0 ? 7 : 0), seed)
          const band = 0.5 + 0.5 * Math.sin(k * 0.9 + seed)
          const t = endGrain ? 0.9 : 0.955 + 0.03 * band + 0.03 * r
          const tc = new vec4(Math.min(1, col.x * t), Math.min(1, col.y * t), Math.min(1, col.z * t * 0.99), col.w)
          let a = base.add(U.uniformScale(-1)).add(V.uniformScale(v0))
          let b = base.add(U).add(V.uniformScale(v0))
          let cc = base.add(U).add(V.uniformScale(v1))
          let d = base.add(U.uniformScale(-1)).add(V.uniformScale(v1))
          // Keep the winding facing outward.
          if (U.cross(V).dot(n) < 0) [a, b, cc, d] = [b, a, d, cc]
          this.quad(a, b, cc, d, n, tc)
        }
      }
    }
  }

  // Cylinder along Y centred at c, with both caps; bevel > 0 rounds off both rims.
  cylinder(c: vec3, r: number, h: number, col: vec4, seg = 16, seed = -1, bevel = 0): void {
    const b = Math.min(bevel, h / 3, r / 3)
    const lo = c.add(new vec3(0, -h / 2 + b, 0)), hi = c.add(new vec3(0, h / 2 - b, 0))
    const capLo = c.add(new vec3(0, -h / 2, 0)), capHi = c.add(new vec3(0, h / 2, 0))
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const ring = (rr: number, a: number) => new vec3(Math.cos(a) * rr, 0, Math.sin(a) * rr)
      const p0 = ring(r, a0), p1 = ring(r, a1)
      const n = new vec3(Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2))
      const t = seed < 0 ? 1 : 0.96 + 0.04 * hash(i, seed)
      const tc = new vec4(col.x * t, col.y * t, col.z * t, col.w)
      this.quad(lo.add(p1), lo.add(p0), hi.add(p0), hi.add(p1), n, tc)
      const q0 = ring(r - b, a0), q1 = ring(r - b, a1)
      this.quad(capHi, capHi.add(q0), capHi.add(q1), capHi, new vec3(0, 1, 0), tc)
      this.quad(capLo, capLo.add(q1), capLo.add(q0), capLo, new vec3(0, -1, 0), tc)
      if (b > 0) {
        const ec = new vec4(tc.x * 0.98, tc.y * 0.97, tc.z * 0.96, tc.w)
        this.quadOut(hi.add(p0), hi.add(p1), capHi.add(q1), capHi.add(q0), n.add(new vec3(0, 1, 0)).normalize(), ec)
        this.quadOut(lo.add(p0), lo.add(p1), capLo.add(q1), capLo.add(q0), n.add(new vec3(0, -1, 0)).normalize(), ec)
      }
    }
  }

  // Tube through a polyline (for the arrow).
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

  // Flat ring in XZ.
  ring(c: vec3, r0: number, r1: number, col: vec4, seg = 40): void {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2
      const P = (r: number, a: number) => new vec3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r)
      this.quad(P(r0, a0), P(r0, a1), P(r1, a1), P(r1, a0), new vec3(0, 1, 0), col, true)
    }
  }

  // Corner brackets of a w x d rectangle in XZ (the work area outline).
  corners(c: vec3, w: number, d: number, arm: number, line: number, col: vec4): void {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = c.x + sx * w / 2, z = c.z + sz * d / 2
        this.box(new vec3(x - sx * arm / 2, c.y, z), arm, 0.15, line, col, true)
        this.box(new vec3(x, c.y, z - sz * arm / 2), line, 0.15, arm, col, true)
      }
    }
  }

  // Append another geometry rotated and translated.
  append(o: Geo, r: quat, t: vec3): void {
    for (let i = 0; i < o.data.length; i += 10) {
      const p = r.multiplyVec3(new vec3(o.data[i], o.data[i + 1], o.data[i + 2])).add(t)
      const n = r.multiplyVec3(new vec3(o.data[i + 3], o.data[i + 4], o.data[i + 5]))
      this.data.push(p.x, p.y, p.z, n.x, n.y, n.z, o.data[i + 6], o.data[i + 7], o.data[i + 8], o.data[i + 9])
    }
    for (const k of o.idx) this.idx.push(k + this.count)
    this.count += o.count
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

// Textured quad in XY facing +Z (for the logo).
function texQuad(w: number, h: number): RenderMesh {
  const b = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3, normalized: true},
    {name: "texture0", components: 2},
    {name: "color", components: 4},
  ])
  b.topology = MeshTopology.Triangles
  b.indexType = MeshIndexType.UInt16
  const x = w / 2, y = h / 2
  b.appendVerticesInterleaved([
    -x, -y, 0, 0, 0, 1, 0, 0, 1, 1, 1, 1,
    x, -y, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1,
    x, y, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1,
    -x, y, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1,
  ])
  b.appendIndices([0, 1, 2, 0, 2, 3])
  b.updateMesh()
  return b.getMesh()
}

function pegsGeo(p: Pegs, col: vec4, layout: boolean): Geo {
  const g = new Geo()
  const one = new Geo()
  one.cylinder(vec3.zero(), p.r, p.len, col, 10)
  if (p.head) one.cylinder(new vec3(0, p.len / 2, 0), p.r * 1.8, 0.5, col, 10)
  const pts = layout ? p.layout : p.build
  const rot = layout ? p.layoutRot : p.buildRot
  for (const c of pts) g.append(one, rot, c)
  return g
}

function frameBars(s: number, bar: number): {c: vec3, size: vec3}[] {
  const h = s / 2 - bar / 2
  return [
    {c: new vec3(0, 0, -h), size: new vec3(s, bar, bar)}, {c: new vec3(0, 0, h), size: new vec3(s, bar, bar)},
    {c: new vec3(-h, 0, 0), size: new vec3(bar, bar, s - 2 * bar)}, {c: new vec3(h, 0, 0), size: new vec3(bar, bar, s - 2 * bar)},
  ]
}

const HOLE_COL = new vec4(0.16, 0.11, 0.07, 1)
const SLOT_COL = new vec4(0.35, 0.36, 0.4, 1)

function partGeo(k: KindDef, layout: boolean, seed: number): Geo {
  const g = new Geo()
  if (k.shape === "box") g.wood(vec3.zero(), k.dims, k.color, seed)
  else if (k.shape === "cyl") g.cylinder(vec3.zero(), k.dims.x / 2, k.dims.y, k.color, 32, seed, 0.6)
  else if (k.shape === "frame") for (const b of frameBars(k.dims.x, k.dims.y)) g.wood(b.c, b.size, k.color, seed + b.c.x)
  else if (k.pegs) return pegsGeo(k.pegs, k.color, layout)
  // Pre-drilled holes where the next part goes, cam locks, and the leg's threaded stud.
  for (const h of k.holes ?? []) g.disc(h.pos, h.n, h.r, HOLE_COL)
  for (const cm of k.cams ?? []) {
    g.disc(cm.pos, cm.n, cm.r, STEEL, 16)
    g.box(cm.pos.add(cm.n.uniformScale(0.07)), cm.r * 1.4, 0.02, 0.18, SLOT_COL, true)
  }
  if (k.stud) {
    g.cylinder(new vec3(0, -k.dims.y / 2 - k.stud / 2, 0), 0.45, k.stud, STEEL, 10)
    g.disc(new vec3(0, -k.dims.y / 2, 0), new vec3(0, -1, 0), 1.1, STEEL, 12)
  }
  return g
}

/** The finished piece, assembled and standing upright (product-local, floor at y = 0). */
function productGeo(p: ProductDef): Geo {
  const g = new Geo()
  const kindOf = (l: string) => p.kinds.find((k) => k.letter === l) as KindDef
  p.steps.forEach((s, i) => g.append(partGeo(kindOf(s.letter), false, i * 3.7 + 1), s.rot, s.pos))
  if (p.flipHeight <= 0) return g
  const out = new Geo()
  out.append(g, RX(180), new vec3(0, p.flipHeight, 0))
  return out
}

/** Axis-aligned bounds of a geometry: [min, max]. */
function geoBounds(g: Geo): [vec3, vec3] {
  let lo = new vec3(1e9, 1e9, 1e9), hi = new vec3(-1e9, -1e9, -1e9)
  for (let i = 0; i < g.data.length; i += 10) {
    const x = g.data[i], y = g.data[i + 1], z = g.data[i + 2]
    lo = new vec3(Math.min(lo.x, x), Math.min(lo.y, y), Math.min(lo.z, z))
    hi = new vec3(Math.max(hi.x, x), Math.max(hi.y, y), Math.max(hi.z, z))
  }
  return [lo, hi]
}

/** Real W × D × H of the assembled piece in cm, measured from its geometry (studs/bolts excluded). */
export function productSize(p: ProductDef): vec3 {
  const g = new Geo()
  const kindOf = (l: string) => p.kinds.find((k) => k.letter === l) as KindDef
  p.steps.forEach((s) => {
    const k = kindOf(s.letter)
    if (k.pegs) return
    const plain = new Geo()
    if (k.shape === "box") plain.box(vec3.zero(), k.dims.x, k.dims.y, k.dims.z, k.color)
    else if (k.shape === "cyl") plain.cylinder(vec3.zero(), k.dims.x / 2, k.dims.y, k.color, 32)
    else for (const b of frameBars(k.dims.x, k.dims.y)) plain.box(b.c, b.size.x, b.size.y, b.size.z, k.color)
    g.append(plain, s.rot, s.pos)
  })
  const [lo, hi] = geoBounds(g)
  return hi.sub(lo)
}

/** Small icon of a tool for the step card, in the XY plane (about 3 cm wide). */
function toolGeo(t: ToolId): Geo {
  const g = new Geo()
  if (t === "allen") {
    // L-shaped hex key.
    g.box(new vec3(0.3, 0, 0), 3.0, 0.42, 0.42, STEEL, true)
    g.box(new vec3(-1.0, 0.75, 0), 0.42, 1.5, 0.42, STEEL, true)
  } else {
    // Screwdriver: handle + shaft + tip.
    g.box(new vec3(-0.85, 0, 0), 1.7, 0.8, 0.8, AMBER, true)
    g.box(new vec3(0.75, 0, 0), 1.5, 0.22, 0.22, STEEL, true)
    g.box(new vec3(1.6, 0, 0), 0.25, 0.4, 0.08, STEEL, true)
  }
  return g
}

// Ghost: dim translucent fill (additive) plus bright edges, so it reads as a glowing outline.
function ghostGeo(k: KindDef): Geo {
  const g = new Geo()
  const edges = (c: vec3, d: vec3) => {
    const e = 0.35, x = d.x / 2, y = d.y / 2, z = d.z / 2
    for (const sy of [-1, 1]) for (const sz of [-1, 1]) g.box(c.add(new vec3(0, sy * y, sz * z)), d.x + e, e, e, CYAN, true)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(c.add(new vec3(sx * x, 0, sz * z)), e, d.y + e, e, CYAN, true)
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.box(c.add(new vec3(sx * x, sy * y, 0)), e, e, d.z + e, CYAN, true)
  }
  if (k.shape === "box") {
    g.box(vec3.zero(), k.dims.x, k.dims.y, k.dims.z, GHOST_FILL, true)
    edges(vec3.zero(), k.dims)
  } else if (k.shape === "cyl") {
    g.cylinder(vec3.zero(), k.dims.x / 2, k.dims.y, GHOST_FILL, 28)
    g.ring(new vec3(0, k.dims.y / 2, 0), k.dims.x / 2 - 0.35, k.dims.x / 2 + 0.05, CYAN)
    g.ring(new vec3(0, -k.dims.y / 2, 0), k.dims.x / 2 - 0.35, k.dims.x / 2 + 0.05, CYAN)
  } else if (k.shape === "frame") {
    for (const b of frameBars(k.dims.x, k.dims.y)) {
      g.box(b.c, b.size.x, b.size.y, b.size.z, GHOST_FILL, true)
      edges(b.c, b.size)
    }
  } else if (k.pegs) {
    return pegsGeo(k.pegs, CYAN, false)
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

function plate(so: SceneObject, w: number, h: number, color: vec4, radius = 1.2): RoundedRectangle {
  so.createComponent("Component.Canvas")
  const p = so.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
  p.size = new vec2(w, h)
  p.cornerRadius = radius
  p.backgroundColor = color
  return p
}

/** Rotation that turns an object's +Z (the readable side of text) toward dir. */
/**
 * Control point of the arrow-shaped flight from a to b (same frame, Y up): arcs up and bows a
 * little to the user's left, matching the arrow drawn for the step.
 */
function arcControl(a: vec3, b: vec3): vec3 {
  const flat = new vec3(b.x - a.x, 0, b.z - a.z)
  let side = flat.length > 0.01 ? new vec3(-flat.z, 0, flat.x).normalize() : new vec3(-1, 0, 0)
  if (side.x > 0) side = side.uniformScale(-1)
  const lift = 2 * (ARROW_LIFT + Math.max(0, b.y - a.y) * 0.12)   // a quadratic Bezier peaks at half the control height
  return a.add(b).uniformScale(0.5).add(new vec3(0, lift, 0)).add(side.uniformScale(4))
}

function facing(dir: vec3): quat {
  const hl = Math.sqrt(dir.x * dir.x + dir.z * dir.z)
  const yaw = Math.atan2(dir.x, dir.z)
  const elev = Math.atan2(dir.y, hl)
  return RY(yaw * 180 / Math.PI).multiply(RX(-elev * 180 / Math.PI))
}

const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.round(sec))
  const m = Math.floor(s / 60)
  return `${m < 10 ? "0" : ""}${m}:${s % 60 < 10 ? "0" : ""}${s % 60}`
}

// ─── Runtime records ────────────────────────────────────────────────────────

interface Part {
  name: string
  letter: string
  kind: KindDef
  so: SceneObject
  visual: RenderMeshVisual
  slotPos: vec3
  slotRot: quat
  interactable: Interactable
  collider: ColliderComponent
  manip: InteractableManipulation
  mat: Material                // own copy: hover highlight
  placed: boolean
  held: boolean
  down: boolean                // a pinch on this part is in progress
  downPos: vec3                // where the part was when the pinch started (world)
  downAt: number               // clock time the pinch started
  hover: number                // interactors hovering the part or its tag
  hl: number                   // highlight 0..1 (eased)
  glow: number                 // last applied highlight (hover or the pulse of the part to pick)
  tray: SceneObject | null      // light tray under a hardware pack
}

interface Tag {
  letter: string
  so: SceneObject
  text: Text
  kind: KindDef
}

interface Tween {
  so: SceneObject
  fromP: vec3
  toP: vec3
  fromR: quat
  toR: quat
  fromS: number
  toS: number
  t: number
  dur: number
  delay: number
  arc: number
  ctrl?: vec3                  // quadratic Bezier control point (same frame as fromP/toP)
  done?: () => void
}

export type Phase = "splash" | "chooser" | "scanning" | "product" | "inventory" | "build" | "complete"

/** Snapshot of the flow, for LEAF tests and debugging. */
export interface FlatpackState {
  phase: Phase
  product: string
  productTitle: string
  placed: boolean              // the work area is laid out (inventory onward)
  step: number                 // 0-based current step; == totalSteps when complete
  totalSteps: number
  complete: boolean
  counterText: string
  instructionText: string
  instructionWords: number
  ghostVisible: boolean
  ghostType: string            // letter of the current step's part
  ghostPulseScale: number
  arrowVisible: boolean
  trayVisible: boolean         // the floor layout of parts
  reticleVisible: boolean      // kept for older tests: the splash box is the placement cue now
  boxVisible: boolean
  boxLabelText: string
  splashVisible: boolean
  chooserVisible: boolean
  inventoryCardVisible: boolean
  scanCount: number
  mistakeVisible: boolean
  mistakeText: string
  flashingPart: string
  flashingTag: string
  pulsingTag: string
  clickCount: number
  lastClickStep: number
  completionVisible: boolean
  completionText: string       // "Table assembled"
  completionCardText: string   // "Table assembled · 00:42"
  totalTimeText: string        // "00:42"
  placedParts: string[]
  pinchHintVisible: boolean    // first-time "Pinch the part" line is on screen
  pinchHintText: string
  hoveredParts: string[]       // parts currently highlighted by a hover
  hoverHighlight: number       // strongest hover highlight on a layout part (0..1)
  productCardVisible: boolean  // the product card right after the scan
  productCardTitle: string
  productCardSize: string      // "45 × 45 × 50 cm"
  productCardInfo: string[]    // material · weight, time · people
  productCardTools: string     // "Allen key 4 mm · included"
  productModelVisible: boolean // the turning 3D preview of the finished piece
  stepToolVisible: boolean     // the tool icon on the step card
  stepToolText: string         // "Allen key" (empty when the step needs no tool)
  stepFooterText: string       // tool + tip line on the step card
}

export interface InventoryEntry {
  letter: string
  qty: number
  tagText: string
  tagVisible: boolean
  parts: string[]
}

@component
export class FlatpackController extends BaseScriptComponent {
  static instance: FlatpackController | null = null

  private cam!: SceneObject
  private root!: SceneObject
  private areaRoot!: SceneObject       // floor frame of the work area
  private outline!: SceneObject
  private outlineMat!: Material
  private layoutRoot!: SceneObject     // parts lying on the floor
  private buildRoot!: SceneObject
  private ghostRoot!: SceneObject
  private ghosts: SceneObject[] = []
  private ghostMats: Material[] = []
  private ghostAlpha: number[] = []
  private arrow!: SceneObject
  private arrowVisual!: RenderMeshVisual
  private arrowMat!: Material
  private arrowAlpha = 0
  private flashMat!: Material
  private logoMat!: Material

  // Box + splash + chooser (world-anchored above the box)
  private box!: SceneObject
  private boxLabel!: SceneObject
  private boxLabelName!: Text
  private boxLabelSub!: Text
  private scanBar!: SceneObject
  private scanHintText!: Text
  private scanHint!: SceneObject
  private bracketMat!: Material
  private splash!: SceneObject
  private chooser!: SceneObject

  // Follow card
  private hud!: SceneObject
  private hudInit = false
  private hudYaw = 0
  private hudYawGoal = 0
  private hudPitch = 0
  private card!: SceneObject
  private counterText!: Text
  private instructionText!: Text
  private doneBtn!: SceneObject
  private hint!: SceneObject
  private hintText!: Text
  private invCard!: SceneObject
  private completeCard!: SceneObject
  private productCard!: SceneObject
  private pcTitle!: Text
  private pcSize!: Text
  private pcInfo1!: Text
  private pcInfo2!: Text
  private pcTools!: Text
  private pcSpin!: SceneObject
  private pcMesh!: SceneObject
  private pcMeshVisual!: RenderMeshVisual
  private stepFooter!: SceneObject
  private stepToolIcon!: SceneObject
  private stepToolVisual!: RenderMeshVisual
  private stepFooterText!: Text
  private pcAngle = 0
  private completeText!: Text

  private clickEmitter!: SceneObject
  private clickAudio!: AudioComponent
  private errorAudio!: AudioComponent
  private chimeAudio!: AudioComponent

  private product: ProductDef = TABLE
  private parts: Part[] = []
  private tags: Tag[] = []
  private tweens: Tween[] = []
  private pops: {so: SceneObject, t: number}[] = []

  private phase: Phase = "splash"
  private floorY = -FLOOR_FALLBACK
  private floorFound = false
  private hitSession: HitTestSession | null = null
  private probeTimer = 0
  private areaSet = false
  private placedFrom = vec3.zero()   // eye position / view direction of the last area placement
  private placedDir = new vec3(0, 0, -1)
  private workFrom = vec3.zero()     // eye position / view direction of the last work-zone placement
  private workDir = new vec3(0, 0, -1)
  private trays: SceneObject[] = []
  private turnOn = false             // completion turntable
  private turnAngle = 0
  private turnBase = Q0
  private scanT = -1
  private scanCount = 0
  private step = 0
  private clock = 0
  private startTime = 0
  private endTime = 0
  private hintUntil = -1
  private flashPart: Part | null = null
  private flashTag: Tag | null = null
  private wrongHeld: Part | null = null
  private clickCount = 0
  private lastClickStep = -1
  private lastDoneAt = -1e9
  private committing = false
  private pinchHint!: SceneObject
  private pinchHintText!: Text
  private pinchHintAlpha = 0
  private pinchHintDone = false   // once per session: hidden for good after the first placement
  private lastPinchAt = -1e9     // clock of the latest hand pinch-down
  private ghostScale = 1
  private completionTime = ""

  onAwake(): void {
    FlatpackController.instance = this
    ThemeService.getInstance().setTheme(System3)
    this.root = this.getSceneObject()
    this.cam = this.findCamera()

    const add = (m: Material) => {
      const c = m.clone()
      c.mainPass.blendMode = BlendMode.Add
      return c
    }
    this.flashMat = add(GLOW_MAT)
    this.arrowMat = add(GLOW_MAT)
    this.outlineMat = add(GLOW_MAT)
    this.bracketMat = add(GLOW_MAT)
    // The logo PNG has a transparent background: draw it with alpha blending.
    this.logoMat = LOGO_MAT.clone()
    this.logoMat.mainPass.blendMode = BlendMode.Normal
    this.logoMat.mainPass.baseTex = LOGO_TEX

    this.areaRoot = obj(this.root, "FP_WorkArea")
    this.buildBox()
    this.buildSplash()
    this.buildChooser()
    this.buildWorkArea()
    this.buildHud()
    this.placeArea()
    this.showSplash()

    try {
      const wq = require("LensStudio:WorldQueryModule") as WorldQueryModule
      this.hitSession = wq.createHitTestSession()
      this.hitSession.start()
    } catch (e) {
      this.hitSession = null   // no World Query (e.g. editor without Specs): fallback floor
    }

    this.createEvent("OnStartEvent").bind(() => this.bindInput())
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

  private logo(parent: SceneObject, name: string, pos: vec3, width: number, rot?: quat): SceneObject {
    const so = obj(parent, name, pos, rot)
    visual(so, texQuad(width, width / LOGO_ASPECT), this.logoMat)
    return so
  }

  private buildBox(): void {
    this.box = obj(this.areaRoot, "FP_Box", BOX_POS)
    const g = new Geo()
    g.box(new vec3(0, BOX_H / 2, 0), BOX_W, BOX_H, BOX_D, CARDBOARD)
    g.box(new vec3(0, BOX_H + 0.05, 0), 7, 0.1, BOX_D + 0.2, TAPE)                 // tape over the flaps
    g.box(new vec3(0, BOX_H / 2, BOX_D / 2 + 0.05), 7, BOX_H, 0.1, TAPE)
    visual(this.box, g.mesh(), PART_MAT)
    const top = BOX_H + 0.12
    const flat = RX(-90)
    this.logo(this.box, "FP_BoxLogo", new vec3(-14, top, -11), 24, flat)

    // Label (front-right of the lid): white sticker, QR-style code, product name.
    this.boxLabel = obj(this.box, "FP_BoxLabel", new vec3(13, top, 9))
    const lg = new Geo()
    lg.box(vec3.zero(), 24, 0.1, 15, LABEL_WHITE, true)
    const q = 0.95, ox = -6.5, oz = 0
    const finder = (cx: number, cz: number) => {
      lg.box(new vec3(cx, 0.08, cz), 2.85, 0.02, 2.85, INK, true)
      lg.box(new vec3(cx, 0.1, cz), 1.9, 0.02, 1.9, LABEL_WHITE, true)
      lg.box(new vec3(cx, 0.12, cz), 0.95, 0.02, 0.95, INK, true)
    }
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        const inFinder = (i < 3 && j < 3) || (i > 6 && j < 3) || (i < 3 && j > 6)
        if (inFinder || hash(i * 10 + j, 3) < 0.5) continue
        lg.box(new vec3(ox + (i - 4.5) * q, 0.08, oz + (j - 4.5) * q), q, 0.02, q, INK, true)
      }
    }
    finder(ox - 3.5 * q, oz - 3.5 * q)
    finder(ox + 3.5 * q, oz - 3.5 * q)
    finder(ox - 3.5 * q, oz + 3.5 * q)
    visual(this.boxLabel, lg.mesh(), PART_MAT)
    const nameSo = obj(this.boxLabel, "FP_BoxLabelName", new vec3(4.5, 0.2, -1.5), flat)
    this.boxLabelName = txt(nameSo, "SIDE TABLE", 64, 13, 3, INK, 800)
    const subSo = obj(this.boxLabel, "FP_BoxLabelSub", new vec3(4.5, 0.2, 2.2), flat)
    this.boxLabelSub = txt(subSo, "FLATPACK · 10 parts", 38, 13, 2, INK, 500)
    // The label is the scan target: pinching it stands in for scanning the code.
    boxCollider(this.boxLabel, new vec3(26, 5, 17))
    this.boxLabel.createComponent(Interactable.getTypeName())

    // Pulsing cyan viewfinder brackets around the label + an explicit stand-in hint.
    const bg = new Geo()
    bg.corners(new vec3(0, 0.3, 0), 27, 18, 4, 0.5, CYAN)
    visual(obj(this.boxLabel, "FP_ScanBrackets"), bg.mesh(), this.bracketMat)
    this.scanBar = obj(this.boxLabel, "FP_ScanSweep")
    // A bright cyan scan line with a fading trail behind it (own material: always full glow).
    const sb = new Geo()
    sb.box(vec3.zero(), 25.5, 0.3, 0.6, CYAN, true)
    for (let i = 1; i <= 5; i++) {
      const f = 1 - i / 6
      sb.box(new vec3(0, -0.02 * i, -0.6 * i), 25.5, 0.3, 0.6, new vec4(CYAN.x * f, CYAN.y * f, CYAN.z * f, 1), true)
    }
    const sweepMat = GLOW_MAT.clone()
    sweepMat.mainPass.blendMode = BlendMode.Add
    visual(this.scanBar, sb.mesh(), sweepMat)
    this.scanBar.enabled = false
    this.scanHint = obj(this.boxLabel, "FP_ScanHint", new vec3(0, 1, 19))
    this.scanHintText = txt(this.scanHint, "Pinch the label to scan", 70, 30, 3, DIM_CYAN, 600)
  }

  private buildSplash(): void {
    this.splash = obj(this.areaRoot, "FP_Splash", SPLASH_POS)
    plate(this.splash, 40, 21, PLATE, 1.6)
    txt(obj(this.splash, "FP_SplashTitle", new vec3(0, 5.6, 0.5)), "FLATPACK", 260, 38, 6, WHITE, 800)
    txt(obj(this.splash, "FP_SplashBy", new vec3(-11.5, 0.6, 0.5)), "by", 80, 4, 2.4, DIM_CYAN, 500)
    this.logo(this.splash, "FP_SplashLogo", new vec3(2.5, 0.6, 0.5), 21)
    txt(obj(this.splash, "FP_SplashLine", new vec3(0, -4.4, 0.5)), "Point at the code on the box", 100, 38, 3.4,
      WHITE, 600)
    txt(obj(this.splash, "FP_SplashStandIn", new vec3(0, -7.6, 0.5)), "Preview: pinch the box label", 66, 38, 2.4,
      DIM_CYAN, 500)
    const btn = obj(this.splash, "FP_ChooseButton", new vec3(0, -14, 0.5))
    this.pinchButton(btn, "Choose what to build", new vec3(24, 5, 1), "Secondary", () => this.showChooser(), "Capsule")
  }

  private buildChooser(): void {
    this.chooser = obj(this.areaRoot, "FP_Chooser", SPLASH_POS)
    plate(this.chooser, 52, 24, PLATE, 1.6)
    txt(obj(this.chooser, "FP_ChooserTitle", new vec3(0, 8, 0.5)), "Choose what to build", 140, 50, 4.5, WHITE, 700)
    PRODUCTS.forEach((p, i) => {
      const so = obj(this.chooser, `FP_Choose_${p.id}`, new vec3((i - 1) * 16.5, -2.5, 0.5))
      this.pinchButton(so, "", new vec3(15, 12, 1), "Primary", () => this.selectProduct(p.id))
      txt(obj(so, "Title", new vec3(0, 1.6, 0.6)), p.title, 100, 14, 3.4, WHITE, 700)
      txt(obj(so, "Sub", new vec3(0, -2.4, 0.6)), `${partCount(p)} parts · ${p.steps.length} steps`, 64, 14, 2.4,
        DIM_CYAN, 500)
    })
    this.chooser.enabled = false
  }

  private buildWorkArea(): void {
    this.outline = obj(this.areaRoot, "FP_AreaOutline")
    visual(this.outline, new Geo().mesh(), this.outlineMat)
    this.outline.enabled = false
    this.layoutRoot = obj(this.areaRoot, "FP_Layout")
    this.buildRoot = obj(this.areaRoot, "FP_Build")
    this.ghostRoot = obj(this.buildRoot, "FP_Ghost")
    this.arrow = obj(this.areaRoot, "FP_Arrow")
    this.arrowVisual = visual(this.arrow, new Geo().mesh(), this.arrowMat)
    this.arrow.enabled = false
    // First-time hint, shown once per session by the part to pinch on step 1.
    this.pinchHint = obj(this.areaRoot, "FP_PinchHint")
    this.pinchHintText = txt(this.pinchHint, "Pinch the part", 84, 30, 3, WHITE, 600)
    this.pinchHint.enabled = false

    this.clickEmitter = obj(this.buildRoot, "FP_ClickEmitter")
    this.clickAudio = this.clickEmitter.createComponent("Component.AudioComponent") as AudioComponent
    this.clickAudio.audioTrack = CLICK_SFX
    try {
      // Spatial audio needs a listener on the camera (the head).
      const camSo = this.cam
      if (!camSo.getComponent("Component.AudioListenerComponent")) {
        camSo.createComponent("Component.AudioListenerComponent")
      }
      this.clickAudio.spatialAudio.enabled = true
    } catch (e) {
      // Spatial audio unavailable: the click plays flat.
    }
    this.errorAudio = obj(this.areaRoot, "FP_ErrorTone").createComponent("Component.AudioComponent") as AudioComponent
    this.errorAudio.audioTrack = ERROR_SFX
    this.chimeAudio = obj(this.box, "FP_Chime").createComponent("Component.AudioComponent") as AudioComponent
    this.chimeAudio.audioTrack = CHIME_SFX
  }

  private buildHud(): void {
    this.hud = obj(this.root, "FP_Hud")

    // Step card + Done.
    this.card = obj(this.hud, "FP_Card")
    plate(this.card, CARD_W, CARD_H, PLATE)
    this.counterText = txt(obj(this.card, "FP_Counter", new vec3(0, CARD_H / 2 - 1.9, 0.5)), "Step 1/7", 70,
      CARD_W - 3, 2.4, DIM_CYAN, 600)
    this.instructionText = txt(obj(this.card, "FP_Instruction", new vec3(0, 0.3, 0.5)), "", 92, CARD_W - 3, 5,
      WHITE, 700)
    // Always one line: a long instruction shrinks instead of wrapping into the footer.
    this.instructionText.horizontalOverflow = HorizontalOverflow.Shrink
    // Footer: tool icon + "Allen key · tip" (or just the tip) when the step needs it.
    this.stepFooter = obj(this.card, "FP_StepFooter", new vec3(0, -CARD_H / 2 + 1.8, 0.5))
    this.stepToolIcon = obj(this.stepFooter, "FP_StepToolIcon", new vec3(-CARD_W / 2 + 3, 0, 0.3))
    this.stepToolVisual = visual(this.stepToolIcon, toolGeo("allen").mesh(), PART_MAT)
    this.stepFooterText = txt(obj(this.stepFooter, "FP_StepFooterText"), "", 66, FOOTER_W, 2.4, AMBER, 600)
    this.stepFooterText.horizontalAlignment = HorizontalAlignment.Left
    this.stepFooterText.horizontalOverflow = HorizontalOverflow.Shrink
    this.stepFooter.enabled = false
    this.doneBtn = obj(this.card, "FP_DoneButton", new vec3(CARD_W / 2 + 1.2 + BTN_D / 2, 0, 0.5))
    this.pinchButton(this.doneBtn, "Done", new vec3(BTN_D, BTN_D, 1), "Primary", () => this.pressDone(), "Round")
    this.card.enabled = false

    // Mistake hint overlays the card.
    this.hint = obj(this.hud, "FP_MistakeHint", new vec3(0, 0, 1.2))
    plate(this.hint, CARD_W, CARD_H, PLATE_WARN)
    this.hintText = txt(obj(this.hint, "FP_MistakeText", new vec3(0, 0, 0.5)), "", 100, CARD_W - 2, 4, AMBER, 700)
    this.hint.enabled = false

    // Inventory: one line + Start.
    this.invCard = obj(this.hud, "FP_InventoryCard")
    plate(this.invCard, CARD_W, CARD_H, PLATE)
    txt(obj(this.invCard, "FP_InventoryText", new vec3(0, 1.2, 0.5)), "What's in the box", 110, CARD_W - 3, 4, WHITE,
      700)
    txt(obj(this.invCard, "FP_InventorySub", new vec3(0, -2.6, 0.5)), "Find each letter on the floor", 66,
      CARD_W - 3, 2.4, DIM_CYAN, 500)

    // Product card, right after the scan: the whole product at a glance.
    this.productCard = obj(this.hud, "FP_ProductCard", new vec3(0, PC_LIFT, 0))
    plate(this.productCard, PC_W, PC_H, PLATE, 1.6)
    const col = (y: number) => new vec3(PC_TEXT_X, y, 0.5)
    this.pcTitle = txt(obj(this.productCard, "FP_PCTitle", col(5.8)), "", 120, PC_TEXT_W, 4.2, WHITE, 700)
    this.pcSize = txt(obj(this.productCard, "FP_PCSize", col(1.9)), "", 92, PC_TEXT_W, 3.2, WHITE, 600)
    this.pcInfo1 = txt(obj(this.productCard, "FP_PCInfo1", col(-1.5)), "", 66, PC_TEXT_W, 2.4, DIM_CYAN, 500)
    this.pcInfo2 = txt(obj(this.productCard, "FP_PCInfo2", col(-4.0)), "", 66, PC_TEXT_W, 2.4, DIM_CYAN, 500)
    this.pcTools = txt(obj(this.productCard, "FP_PCTools", col(-6.7)), "", 66, PC_TEXT_W, 2.4, AMBER, 600)
    // Turning 3D preview of the finished piece on the left.
    const holder = obj(this.productCard, "FP_ProductModel", new vec3(-PC_W / 2 + 8.5, 1.2, 7))
    this.pcSpin = obj(holder, "Spin")
    this.pcMesh = obj(this.pcSpin, "Mesh")
    this.pcMeshVisual = visual(this.pcMesh, new Geo().mesh(), PART_MAT)
    this.pinchButton(obj(this.productCard, "FP_BoxButton", new vec3(0, -PC_H / 2 - 4, 0.5)), "What's in the box",
      new vec3(20, 5, 1), "Primary", () => this.showInventory(), "Capsule")
    this.productCard.enabled = false
    this.pinchButton(obj(this.invCard, "FP_StartButton", new vec3(CARD_W / 2 + 1.2 + BTN_D / 2, 0, 0.5)), "Start",
      new vec3(BTN_D, BTN_D, 1), "Primary", () => this.startBuild(), "Round")
    this.invCard.enabled = false

    // Completion: "Table assembled · 01:23", small logo, Build another.
    this.completeCard = obj(this.hud, "FP_CompletionCard")
    // Card + button must fit the display width (~57 cm at 100 cm): the pair is centred as a group.
    const cw = CARD_W, bw = 12.5, gap = 1.2
    const body = obj(this.completeCard, "FP_CompleteBody", new vec3(-(gap + bw) / 2, 0, 0))
    plate(body, cw, CARD_H + 2, PLATE, 1.5)
    this.completeText = txt(obj(body, "FP_CompleteTitle", new vec3(0, 2, 0.5)), "", 92, cw - 2, 4, WHITE, 700)
    this.logo(body, "FP_CompleteLogo", new vec3(0, -3.2, 0.5), 11)
    const ba = obj(body, "FP_BuildAnother", new vec3(cw / 2 + gap + bw / 2, 0, 0.5))
    this.pinchButton(ba, "Build another", new vec3(bw, 5, 1), "Primary", () => this.buildAnother(), "Capsule")
    this.completeCard.enabled = false
  }

  /**
   * A UIKit button that takes pinches. A fingertip resting on a button (e.g. hovering it before
   * pinching) completes a near-field poke press with no pinch, and the pinch that follows is a
   * second press: one gesture fired twice. So a poke-mode press only counts if a hand pinched
   * during it; ray (Indirect) and Direct pinches always count.
   */
  private pinchButton(so: SceneObject, label: string, size: vec3, style: string, onPress: () => void,
      shape = "Rectangle"): Button {
    const b = so.createComponent(Button.getTypeName()) as Button
    b.setVariant({shape, style})
    b.size = size
    if (label) txt(obj(so, "Label", new vec3(0, 0, 0.6)), label, size.y < 6 ? 72 : 90, size.x, 3, WHITE, 700)
    let pressStart = 0
    let pressPoke = false
    // The Interactable exists only once the button has initialized (replay event).
    b.onInitialized.add(() => {
      const bi = so.getComponent(Interactable.getTypeName()) as Interactable
      if (!bi) return
      bi.onTriggerStart.add((e: InteractorEvent) => {
        pressStart = this.clock
        pressPoke = !!e.interactor && e.interactor.activeTargetingMode === TargetingMode.Poke
      })
    })
    b.onTriggerUp.add(() => {
      if (pressPoke && this.lastPinchAt < pressStart) return
      onPress()
    })
    return b
  }

  // ─── Product build-out ──────────────────────────────────────────────────

  private clearProduct(): void {
    for (const p of this.parts) p.so.destroy()
    for (const t of this.tags) t.so.destroy()
    for (const g of this.ghosts) g.destroy()
    for (const tr of this.trays) tr.destroy()
    this.trays = []
    this.turnOn = false
    this.parts = []
    this.tags = []
    this.ghosts = []
    this.ghostMats = []
    this.ghostAlpha = []
    this.tweens = []
    this.pops = []
    this.flashPart = null
    this.flashTag = null
    this.wrongHeld = null
    const bt = this.buildRoot.getTransform()
    bt.setLocalRotation(Q0)
    bt.setLocalScale(vec3.one())
  }

  private createProduct(p: ProductDef): void {
    this.clearProduct()
    this.product = p
    this.buildRoot.getTransform().setLocalPosition(p.buildPos)
    const kindOf = (l: string) => p.kinds.find((k) => k.letter === l) as KindDef

    p.steps.forEach((s, i) => {
      const gso = obj(this.ghostRoot, `FP_Ghost_${i + 1}_${s.letter}`, s.pos, s.rot)
      const m = GLOW_MAT.clone()
      m.mainPass.blendMode = BlendMode.Add
      m.mainPass.baseColor = new vec4(0, 0, 0, 1)
      visual(gso, ghostGeo(kindOf(s.letter)).mesh(), m)
      gso.enabled = false
      this.ghosts.push(gso)
      this.ghostMats.push(m)
      this.ghostAlpha.push(0)
    })

    p.slots.forEach((sl, i) => {
      const k = kindOf(sl.letter)
      const so = obj(this.layoutRoot, `FP_Part_${sl.name}`, sl.pos, sl.rot)
      const mat = PART_MAT.clone()
      const vis = visual(obj(so, "Visual"), partGeo(k, true, i * 3.7 + 1).mesh(), mat)
      // Generous tap targets: single parts get a wide margin; parts lying side by side (legs,
      // panels, the shingled shelves) keep a slim one so no target covers a neighbour.
      let colSize: vec3
      if (k.pegs) {
        const n = k.pegs.layout.length
        colSize = new vec3(n * 2 + 9, 6, k.pegs.len + 6)
      } else colSize = k.dims.add(k.qty > 1 ? new vec3(1.5, 2, 1.5) : new vec3(5, 4, 5))
      const collider = boxCollider(so, colSize)
      const interactable = so.createComponent(Interactable.getTypeName()) as Interactable
      const manip = so.createComponent(InteractableManipulation.getTypeName()) as InteractableManipulation
      manip.setCanTranslate(true)
      manip.setCanRotate(false)
      manip.setCanScale(false)
      let tray: SceneObject | null = null
      if (k.pegs) {
        vis.getSceneObject().getTransform().setLocalScale(vec3.one().uniformScale(PEG_LAYOUT_SCALE))
        colSize = colSize.uniformScale(PEG_LAYOUT_SCALE)
        const sh = Shape.createBoxShape()
        sh.size = colSize
        collider.shape = sh
        const half = pegHalf(k).uniformScale(PEG_LAYOUT_SCALE)
        tray = obj(this.layoutRoot, `FP_Tray_${sl.letter}`, new vec3(sl.pos.x, 0.05, sl.pos.z))
        const tg = new Geo()
        tg.box(vec3.zero(), half.x * 2 + 4, 0.1, half.z * 2 + 4, TRAY_FILL, true)
        tg.corners(new vec3(0, 0.1, 0), half.x * 2 + 4, half.z * 2 + 4, 2.5, 0.35, EDGE)
        visual(tray, tg.mesh(), PART_MAT)
        tray.enabled = false
        this.trays.push(tray)
      }
      so.enabled = false   // shown when the parts fly out of the box
      const part: Part = {name: sl.name, letter: sl.letter, kind: k, so, visual: vis, slotPos: sl.pos, slotRot: sl.rot,
        interactable, collider, manip, mat, placed: false, held: false, down: false, downPos: vec3.zero(), downAt: 0, hover: 0,
        hl: 0, glow: -1, tray}
      // A pinch arrives as trigger start/end and (when it grabs) manipulation start/end; both
      // feed one idempotent press/release so a pinch is handled exactly once.
      interactable.onTriggerStart.add(() => this.onGrab(part))
      manip.onManipulationStart.add(() => this.onGrab(part))
      interactable.onTriggerEnd.add(() => this.onRelease(part))
      interactable.onTriggerCanceled.add(() => this.onRelease(part))
      manip.onManipulationEnd.add(() => this.onRelease(part))
      interactable.onHoverEnter.add(() => part.hover++)
      interactable.onHoverExit.add(() => (part.hover = Math.max(0, part.hover - 1)))
      this.parts.push(part)
    })

    // Letter tags turned toward the eye (fixed once the area is laid out).
    const eye = this.areaRoot.getTransform().getInvertedWorldTransform()
      .multiplyPoint(this.cam.getTransform().getWorldPosition())
    for (const t of p.tags) {
      const so = obj(this.layoutRoot, `FP_Tag_${t.letter}`, t.pos, facing(eye.sub(t.pos)))
      plate(so, 7.5, 3.8, PLATE, 1.9)
      const text = txt(obj(so, "Text", new vec3(0, 0, 0.3)), "", 96, 7, 3, WHITE, 700)
      const tag: Tag = {letter: t.letter, so, text, kind: kindOf(t.letter)}
      // The letter tag is a tap target too: it stands for the next part with that letter.
      boxCollider(so, new vec3(9, 5, 1.5))
      const ti = so.createComponent(Interactable.getTypeName()) as Interactable
      ti.onTriggerEnd.add(() => {
        const p = this.nextPart(tag.letter)
        if (p) this.tapPart(p)
      })
      ti.onHoverEnter.add(() => {
        const p = this.nextPart(tag.letter)
        if (p) p.hover++
      })
      ti.onHoverExit.add(() => {
        for (const p of this.parts) if (p.letter === tag.letter) p.hover = Math.max(0, p.hover - 1)
      })
      this.tags.push(tag)
      this.refreshTag(tag)
      so.enabled = false
    }

    const og = new Geo()
    og.corners(vec3.zero(), p.footprint.x + 12, p.footprint.y + 12, 7, 0.5, EDGE)
    ;(this.outline.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mesh = og.mesh()
    this.outline.getTransform().setLocalPosition(new vec3(p.buildPos.x, 0.1, p.buildPos.z))

    this.boxLabelName.text = p.boxName
    this.boxLabelSub.text = `FLATPACK · ${partCount(p)} parts`
  }

  private remaining(tag: Tag): number {
    const ps = this.parts.filter((p) => p.letter === tag.letter)
    if (tag.kind.pegs) return ps.some((p) => !p.placed) ? tag.kind.qty : 0
    return ps.filter((p) => !p.placed).length
  }

  private refreshTag(tag: Tag): void {
    const n = this.remaining(tag)
    tag.text.text = n > 1 ? `${tag.letter} ×${n}` : tag.letter
    if (n === 0) tag.so.enabled = false
  }

  // ─── Placement ──────────────────────────────────────────────────────────

  /** Lay the work area on the floor straight ahead of the user (until the box is scanned). */
  private placeArea(): void {
    const ct = this.cam.getTransform()
    const o = ct.getWorldPosition()
    const f = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const flat = new vec3(f.x, 0, f.z)
    const d = flat.length > 0.01 ? flat.normalize() : new vec3(0, 0, -1)
    const y = this.floorFound ? this.floorY : o.y - FLOOR_FALLBACK
    this.placedFrom = o
    this.placedDir = d
    const pos = new vec3(o.x + d.x * AREA_DIST, y, o.z + d.z * AREA_DIST)
    const t = this.areaRoot.getTransform()
    t.setWorldPosition(pos)
    t.setWorldRotation(RY(Math.atan2(-d.x, -d.z) * 180 / Math.PI))
    // Splash / chooser face the eye.
    const eye = t.getInvertedWorldTransform().multiplyPoint(o)
    const r = facing(eye.sub(SPLASH_POS))
    this.splash.getTransform().setLocalRotation(r)
    this.chooser.getTransform().setLocalRotation(r)
    this.scanHint.getTransform().setWorldRotation(facing(o.sub(this.scanHint.getTransform().getWorldPosition())))
  }

  /** Floor height from World Query: a ray from the eye through the work area spot. */
  /**
   * Before the scan the splash + box follow the user: if the eye has moved or turned noticeably
   * since the area was placed, place it again in front of them and look for the floor anew.
   */
  private followEye(): void {
    const ct = this.cam.getTransform()
    const o = ct.getWorldPosition()
    const f = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const flat = new vec3(f.x, 0, f.z)
    if (flat.length < 0.01) return
    const turned = flat.normalize().dot(this.placedDir) < Math.cos(deg(12))
    if (o.distance(this.placedFrom) < 15 && !turned) return
    this.floorFound = false
    this.probeTimer = 0
    this.placeArea()
  }

  /** Eye-relative angles (deg) of a world point: x right, y up from the view centre. */
  private eyeAngles(inv: mat4, q: vec3): vec2 {
    const c = inv.multiplyPoint(q)
    if (c.z > -1) return new vec2(99, 99)
    return new vec2(Math.atan2(c.x, -c.z) * 180 / Math.PI, Math.atan2(c.y, -c.z) * 180 / Math.PI)
  }

  /** How far the points overflow the view bands (deg, <= 0 means everything fits). */
  private overflow(inv: mat4, origin: vec3, rot: quat, build: vec3[], layout: vec3[], yhiBuild: number): number {
    let over = -1e9
    const test = (q: vec3, yhi: number) => {
      const a = this.eyeAngles(inv, origin.add(rot.multiplyVec3(q)))
      over = Math.max(over, Math.abs(a.x) - FIT_HX, a.y - yhi, FIT_YLO - a.y)
    }
    for (const q of build) test(q, yhiBuild)
    for (const q of layout) test(q, FIT_YHI_PARTS)
    return over
  }

  /**
   * Lay the work zone (build spot + parts row) on the floor straight ahead of the user (yaw
   * only), at the nearest distance where it all fits the display from where they look now.
   */
  private placeWork(): void {
    const ct = this.cam.getTransform()
    const o = ct.getWorldPosition()
    const f = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const flat = new vec3(f.x, 0, f.z)
    const dir = flat.length > 0.01 ? flat.normalize() : new vec3(0, 0, -1)
    const rot = RY(Math.atan2(-dir.x, -dir.z) * 180 / Math.PI)
    const y = this.floorFound ? this.floorY : o.y - FLOOR_FALLBACK
    const inv = ct.getInvertedWorldTransform()
    const pts = workPoints(this.product)
    let best = WORK_MIN_CM, bestOver = 1e9
    for (let d = WORK_MIN_CM; d <= WORK_MAX_CM; d += 2) {
      const over = this.overflow(inv, new vec3(o.x + dir.x * d, y, o.z + dir.z * d), rot, pts.build, pts.layout,
        FIT_YHI_BUILD)
      if (over < bestOver - 1e-3) {
        bestOver = over
        best = d
      }
      if (over <= 0) break
    }
    this.workFrom = o
    this.workDir = dir
    const t = this.areaRoot.getTransform()
    t.setWorldPosition(new vec3(o.x + dir.x * best, y, o.z + dir.z * best))
    t.setWorldRotation(rot)
    // Letter tags turn to the eye again.
    const eye = t.getInvertedWorldTransform().multiplyPoint(o)
    for (const tag of this.tags) {
      const tt = tag.so.getTransform()
      tt.setLocalRotation(facing(eye.sub(tt.getLocalPosition())))
    }
  }

  /** Has the head moved or turned since the work zone was laid out? */
  private workMoved(): boolean {
    const ct = this.cam.getTransform()
    const f = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const flat = new vec3(f.x, 0, f.z)
    if (flat.length < 0.01) return false
    return ct.getWorldPosition().distance(this.workFrom) > 10 || flat.normalize().dot(this.workDir) < Math.cos(deg(3))
  }

  /**
   * Completion: how far toward the user (area +Z) the finished piece moves into the freed floor
   * so the whole piece, turning on its turntable, sits below the completion card.
   */
  private presentOffset(): number {
    const p = this.product
    const h = productSize(p).y
    const r = Math.sqrt(p.footprint.x * p.footprint.x + p.footprint.y * p.footprint.y) / 2
    const pts: vec3[] = []
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, h]) pts.push(new vec3(x * r, y, z * r))
    const t = this.areaRoot.getTransform()
    const inv = this.cam.getTransform().getInvertedWorldTransform()
    // Nearest offset (toward or away from the user) with a 1° margin; else the least overflow.
    let best = 0, bestOver = 1e9
    for (let i = 0; i <= 120; i++) {
      const z = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 2
      if (z < -100) continue
      const origin = t.getWorldTransform().multiplyPoint(p.buildPos.add(new vec3(0, 0, z)))
      const over = this.overflow(inv, origin, t.getWorldRotation(), pts, [], FIT_YHI_PARTS)
      if (over <= -1) return z
      if (over < bestOver - 1e-3) {
        bestOver = over
        best = z
      }
    }
    return best
  }

  private probeFloor(dt: number): void {
    if (!this.hitSession || this.areaSet) return
    this.probeTimer -= dt
    if (this.probeTimer > 0) return
    this.probeTimer = 0.25
    const o = this.cam.getTransform().getWorldPosition()
    const spot = this.areaRoot.getTransform().getWorldPosition()
    const end = o.add(spot.sub(o).uniformScale(2.5))
    this.hitSession.hitTest(o, end, (r: WorldQueryHitTestResult | null) => {
      if (!r || this.areaSet || r.normal.y < 0.85) return
      if (!this.floorFound || Math.abs(r.position.y - this.floorY) > 1) {
        this.floorY = r.position.y
        this.floorFound = true
        this.placeArea()
      }
    })
  }

  // ─── Flow ───────────────────────────────────────────────────────────────

  private showSplash(): void {
    this.phase = "splash"
    this.box.enabled = true
    this.box.getTransform().setLocalScale(vec3.one())
    this.splash.enabled = true
    this.chooser.enabled = false
    this.scanHint.enabled = true
    this.scanHintText.text = "Pinch the label to scan"
    this.scanHintText.textFill.color = DIM_CYAN
    this.boxLabel.getComponent("Physics.ColliderComponent").enabled = true
  }

  private showChooser(): void {
    if (this.phase !== "splash" && this.phase !== "complete" && this.phase !== "chooser") return
    this.phase = "chooser"
    this.splash.enabled = false
    this.chooser.enabled = true
    this.box.enabled = true
  }

  /** Box-label pinch (the scan stand-in): scan the product printed on the box. */
  scanBox(): void {
    if (this.phase !== "splash" && this.phase !== "chooser") return
    this.beginScan(this.product)
  }

  /** Chooser button: put that product's label on the box and scan it. */
  selectProduct(id: string): void {
    if (this.phase !== "chooser" && this.phase !== "splash") return
    const p = PRODUCTS.find((x) => x.id === id)
    if (!p) return
    this.beginScan(p)
  }

  private beginScan(p: ProductDef): void {
    this.areaSet = true
    this.createProduct(p)
    this.phase = "scanning"
    this.splash.enabled = false
    this.chooser.enabled = false
    this.scanHintText.text = "Scanning…"
    this.scanHintText.textFill.color = CYAN
    this.boxLabel.getComponent("Physics.ColliderComponent").enabled = false
    this.scanBar.enabled = true
    this.scanT = 0
  }

  private finishScan(): void {
    this.scanBar.enabled = false
    this.scanCount++
    this.chimeAudio.play(1)
    this.showProductCard()
  }

  /** The product card: turning 3D preview, name, size, material, weight, time, people, tools. */
  private showProductCard(): void {
    const p = this.product
    this.phase = "product"
    this.scanHint.enabled = false
    const sz = productSize(p)
    const r = (v: number) => Math.round(v)
    this.pcTitle.text = p.title
    this.pcSize.text = `${r(sz.x)} × ${r(sz.z)} × ${r(sz.y)} cm`
    this.pcInfo1.text = `${p.material} · ${p.weightKg} kg`
    this.pcInfo2.text = `${p.minutes} min · 1 person`
    this.pcTools.text = p.tools.map((t) => `${t.label} · ${t.included ? "included" : "not included"}`).join("\n")
    // Finished piece, centred on its bounds and scaled to fit the card.
    const g = productGeo(p)
    const [lo, hi] = geoBounds(g)
    const size = hi.sub(lo)
    const s = Math.min(PC_MODEL_CM / Math.max(size.x, size.z), PC_MODEL_H_CM / size.y)
    this.pcMeshVisual.mesh = g.mesh()
    const mt = this.pcMesh.getTransform()
    mt.setLocalScale(vec3.one().uniformScale(s))
    mt.setLocalPosition(lo.add(hi).uniformScale(-0.5 * s))
    this.pcAngle = 0
    this.productCard.enabled = true
    this.invCard.enabled = false
    this.card.enabled = false
    this.completeCard.enabled = false
  }

  /** "What's in the box": parts fly out of the box and lie down on the floor with their letter tags. */
  private showInventory(): void {
    if (this.phase !== "product") return
    this.productCard.enabled = false
    this.phase = "inventory"
    this.placeWork()
    this.layoutRoot.enabled = true
    this.buildRoot.enabled = true
    const from = BOX_POS.add(new vec3(0, BOX_H * 0.6, 0))
    for (const tr of this.trays) tr.enabled = true
    this.parts.forEach((p, i) => {
      p.so.enabled = true
      const t = p.so.getTransform()
      t.setLocalPosition(from)
      t.setLocalScale(vec3.one().uniformScale(0.25))
      this.tweens.push({so: p.so, fromP: from, toP: p.slotPos, fromR: Q0, toR: p.slotRot, fromS: 0.25, toS: 1,
        t: 0, dur: FLY_S, delay: 0.15 + i * FLY_STAGGER_S, arc: 22})
    })
    const landed = 0.15 + this.parts.length * FLY_STAGGER_S + FLY_S
    // The emptied box folds away.
    this.tweens.push({so: this.box, fromP: BOX_POS, toP: BOX_POS.add(new vec3(0, -BOX_H / 2, 0)), fromR: Q0, toR: Q0,
      fromS: 1, toS: 0.01, t: 0, dur: 0.45, delay: landed - 0.3, arc: 0, done: () => (this.box.enabled = false)})
    // Tags pop in as the parts settle, then the work area outline and the card.
    for (const tag of this.tags) {
      if (this.remaining(tag) === 0) continue
      tag.so.enabled = true
      tag.so.getTransform().setLocalScale(vec3.one().uniformScale(0.01))
      const pos = tag.so.getTransform().getLocalPosition()
      const rot = tag.so.getTransform().getLocalRotation()
      this.tweens.push({so: tag.so, fromP: pos, toP: pos, fromR: rot, toR: rot, fromS: 0.01, toS: 1, t: 0, dur: 0.3,
        delay: landed - 0.1, arc: 0})
    }
    this.outline.enabled = true
    this.outlineMat.mainPass.baseColor = new vec4(0, 0, 0, 1)
    this.invCard.enabled = true
    this.card.enabled = false
    this.completeCard.enabled = false
  }

  /** Start button: first step. */
  startBuild(): void {
    if (this.phase !== "inventory") return
    // Finish any part still flying so every slot is final.
    this.flushTweens()
    if (this.workMoved()) this.placeWork()
    this.phase = "build"
    this.invCard.enabled = false
    this.card.enabled = true
    this.startTime = this.clock
    this.step = 0
    this.showStep()
  }

  private flushTweens(): void {
    for (const tw of this.tweens.slice()) {
      const tr = tw.so.getTransform()
      tr.setLocalPosition(tw.toP)
      tr.setLocalRotation(tw.toR)
      tr.setLocalScale(vec3.one().uniformScale(tw.toS))
      if (tw.done) tw.done()
    }
    this.tweens = []
  }

  /** Build another: back to the chooser with the box. */
  buildAnother(): void {
    if (this.phase !== "complete") return
    this.clearProduct()
    this.completeCard.enabled = false
    this.outline.enabled = false
    this.buildRoot.getTransform().setLocalPosition(this.product.buildPos)
    this.box.getTransform().setLocalPosition(BOX_POS)
    this.box.getTransform().setLocalScale(vec3.one())
    this.box.enabled = true
    this.boxLabel.getComponent("Physics.ColliderComponent").enabled = true
    this.scanHint.enabled = true
    this.scanHintText.text = "Pinch the label to scan"
    this.scanHintText.textFill.color = DIM_CYAN
    this.step = 0
    this.phase = "complete"
    this.showChooser()
  }

  /** The Done button: completes the current step with the next correct part. */
  pressDone(): void {
    if (this.phase !== "build" || this.step >= this.product.steps.length) return
    // One press = one step: ignore repeats inside the cooldown and while the previous part is
    // still flying in (its step has not advanced, so a second press would place another part).
    if (this.committing || this.clock - this.lastDoneAt < DONE_COOLDOWN_S) return
    this.lastDoneAt = this.clock
    const s = this.product.steps[this.step]
    const part = this.parts.find((p) => !p.placed && p.letter === s.letter && !p.held) ??
      this.parts.find((p) => !p.placed && p.letter === s.letter)
    if (!part) return
    this.commitPart(part, true)
  }

  private nextPart(letter: string): Part | null {
    return this.parts.find((p) => !p.placed && p.letter === letter) ?? null
  }

  private onGrab(p: Part): void {
    if (p.down) return
    p.down = true
    p.held = true
    p.downPos = p.so.getTransform().getWorldPosition()
    p.downAt = this.clock
    if (this.phase !== "build" || p.placed) return
    const want = this.product.steps[this.step].letter
    if (p.letter !== want) {
      this.wrongHeld = p
      this.showMistake(p.letter, want)
    } else this.hideMistake()
  }

  private onRelease(p: Part): void {
    if (!p.down) return
    p.down = false
    p.held = false
    if (this.wrongHeld === p) this.wrongHeld = null
    if (p.placed) return
    // A quick pinch, or one that barely moved the part, is a tap: the right part flies into its slot.
    if (this.clock - p.downAt < TAP_MAX_S || p.so.getTransform().getWorldPosition().distance(p.downPos) < TAP_MOVE_CM) {
      // A quick pinch can still yank the part toward the hand ray: a tap always starts from the
      // floor slot, so the part lifts off the floor rather than from wherever the ray pulled it.
      if (p.so.getTransform().getWorldPosition().distance(p.downPos) >= TAP_MOVE_CM) {
        this.tweens = this.tweens.filter((tw) => tw.so !== p.so)
        p.so.setParentPreserveWorldTransform(this.layoutRoot)
        p.so.getTransform().setLocalPosition(p.slotPos)
        p.so.getTransform().setLocalRotation(p.slotRot)
      }
      this.tapPart(p, true)
      return
    }
    if (this.phase === "build" && !this.committing && p.letter === this.product.steps[this.step].letter) {
      const ghostW = this.ghosts[this.step].getTransform().getWorldPosition()
      // View-aligned snap: a far-field ray (and the preview mouse) moves the part well across the
      // view but poorly in depth, so the part must line up with the ghost as seen from the eye
      // (SNAP_CM off the eye->part ray): held anywhere in front of the ghost, or up to
      // SNAP_DEPTH_CM past it. Releasing it "over" the ghost is what the user sees as a drop.
      const pw = p.so.getTransform().getWorldPosition()
      const ray = pw.sub(this.cam.getTransform().getWorldPosition()).normalize()
      const off = ghostW.sub(pw)
      const along = off.dot(ray)
      const perp = off.sub(ray.uniformScale(along)).length
      if (perp <= SNAP_CM && along >= -SNAP_DEPTH_CM) {
        this.commitPart(p, false)
        return
      }
    }
    this.returnToSlot(p)
  }

  /**
   * Tap-to-place. The right part lifts and flies along the arrow into its ghost; a wrong part
   * hops and settles back with the hint. Shares Done's guard (one advance in flight + cooldown),
   * so a tap and a Done press in the same moment advance once.
   */
  private tapPart(p: Part, hintShown = false): void {
    if (this.phase !== "build" || p.placed || this.step >= this.product.steps.length) return
    const want = this.product.steps[this.step].letter
    if (p.letter !== want) {
      // A pinch on the part already showed the hint on press; a tag tap shows it now.
      if (hintShown && this.hint.enabled) this.hintUntil = this.clock + HINT_SECONDS
      else this.showMistake(p.letter, want)
      this.hopBack(p)
      return
    }
    if (this.committing || this.clock - this.lastDoneAt < DONE_COOLDOWN_S) {
      this.hopBack(p, 0)
      return
    }
    this.lastDoneAt = this.clock
    this.commitPart(p, true)
  }

  /** Lift slightly and settle back on the slot. */
  private hopBack(p: Part, lift = 4): void {
    p.so.setParentPreserveWorldTransform(this.layoutRoot)
    const t = p.so.getTransform()
    this.tweens = this.tweens.filter((tw) => tw.so !== p.so)
    this.tweens.push({so: p.so, fromP: t.getLocalPosition(), toP: p.slotPos, fromR: t.getLocalRotation(),
      toR: p.slotRot, fromS: 1, toS: 1, t: 0, dur: 0.45, delay: 0, arc: lift})
  }

  /** Test hook: a tap (pinch without moving) on a part by name. */
  simulateTap(name: string): boolean {
    const p = this.parts.find((x) => x.name === name)
    if (!p) return false
    this.tapPart(p)
    return true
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
    if (atGhost && this.step < this.product.steps.length) {
      p.so.getTransform().setWorldPosition(this.ghosts[this.step].getTransform().getWorldPosition())
    }
    this.onRelease(p)
    return true
  }

  private commitPart(p: Part, animate: boolean): void {
    const s = this.product.steps[this.step]
    const stepIndex = this.step
    p.placed = true
    p.hover = 0
    p.interactable.enabled = false
    p.manip.enabled = false
    // Placed parts are not interactive: drop the collider so it never blocks a grab of a part
    // still in the layout.
    p.collider.enabled = false
    p.so.setParentPreserveWorldTransform(this.buildRoot)
    if (p.kind.pegs) {
      p.visual.mesh = partGeo(p.kind, false, 0).mesh()
      p.visual.getSceneObject().getTransform().setLocalScale(vec3.one())
      if (p.tray) p.tray.enabled = false
    }
    const tag = this.tags.find((t) => t.letter === p.letter)
    if (tag) this.refreshTag(tag)
    this.hideMistake()
    this.pinchHintDone = true
    this.committing = true
    const finish = () => {
      this.committing = false
      // The cooldown restarts when the step actually advances, so a repeat press that lands just
      // after the fly-in (slow frames) is still ignored.
      this.lastDoneAt = this.clock
      this.advance(stepIndex, s)
    }
    // The arrow hides at once (before finish() may show the next step's arrow); the ghost fades
    // out (update) while the part flies in.
    this.arrow.enabled = false
    const t = p.so.getTransform()
    t.setLocalScale(vec3.one())
    if (animate) {
      // Fly along the same curve the arrow draws: up, over (bowing to the user's left), down.
      this.tweens = this.tweens.filter((tw) => tw.so !== p.so)
      const from = t.getLocalPosition()
      this.tweens.push({so: p.so, fromP: from, toP: s.pos, fromR: t.getLocalRotation(), toR: s.rot,
        fromS: 1, toS: 1, t: 0, dur: FLY_PART_S, delay: 0, arc: 0, ctrl: arcControl(from, s.pos), done: finish})
    } else {
      t.setLocalPosition(s.pos)
      t.setLocalRotation(s.rot)
      finish()
    }
  }

  private advance(stepIndex: number, s: StepDef): void {
    this.clickEmitter.getTransform().setLocalPosition(s.pos)
    this.clickAudio.play(1)
    this.clickCount++
    this.lastClickStep = stepIndex
    const placed = this.parts.find((p) => p.placed && p.so.getTransform().getLocalPosition().distance(s.pos) < 0.01)
    if (placed) this.pops.push({so: placed.so, t: 0})
    this.step = stepIndex + 1
    if (this.step >= this.product.steps.length) this.complete()
    else this.showStep()
  }

  private showStep(): void {
    const s = this.product.steps[this.step]
    this.counterText.text = `Step ${this.step + 1}/${this.product.steps.length}`
    this.instructionText.text = s.text
    // Tool + tip footer.
    const toolName = s.tool ? TOOL_NAMES[s.tool] : ""
    this.stepFooterText.text = toolName && s.tip ? `${toolName} · ${s.tip}` : toolName || (s.tip ? `Tip: ${s.tip}` : "")
    this.stepFooter.enabled = this.stepFooterText.text.length > 0
    this.stepToolIcon.enabled = !!s.tool
    if (s.tool) this.stepToolVisual.mesh = toolGeo(s.tool).mesh()
    const left = -CARD_W / 2 + (s.tool ? 5 : 1.5)
    this.stepFooterText.getSceneObject().getTransform().setLocalPosition(new vec3(left + FOOTER_W / 2, 0, 0))
    const g = this.ghosts[this.step]
    g.enabled = true
    this.ghostAlpha[this.step] = 0
    this.rebuildArrow()
    if (!this.pinchHintDone && this.step === 0) this.placePinchHint(s.letter)
  }

  /** "Pinch the part" just above the letter tag of the part to pinch, turned to the eye. */
  private placePinchHint(letter: string): void {
    const tag = this.product.tags.find((t) => t.letter === letter)
    if (!tag) return
    const pos = tag.pos.add(new vec3(0, 6, 0))
    const eye = this.areaRoot.getTransform().getInvertedWorldTransform()
      .multiplyPoint(this.cam.getTransform().getWorldPosition())
    const t = this.pinchHint.getTransform()
    t.setLocalPosition(pos)
    t.setLocalRotation(facing(eye.sub(pos)))
    this.pinchHintAlpha = 0
    this.pinchHintText.textFill.color = new vec4(0, 0, 0, 0)
    this.pinchHint.enabled = true
  }

  private rebuildArrow(): void {
    const s = this.product.steps[this.step]
    const part = this.parts.find((p) => !p.placed && p.letter === s.letter)
    if (!part) {
      this.arrow.enabled = false
      return
    }
    const inv = this.areaRoot.getTransform().getInvertedWorldTransform()
    const a = inv.multiplyPoint(part.so.getTransform().getWorldPosition())
    const b = inv.multiplyPoint(this.ghosts[this.step].getTransform().getWorldPosition())
    const k = part.kind
    const halfH = k.pegs ? 3 : k.dims.y / 2
    const p0 = a.add(new vec3(0, 5, 0))
    const p2 = b.add(new vec3(0, Math.min(halfH, 10) + 3, 0))
    // Arc up and bow a little to the user's left so the path reads even when it runs away from
    // the user (layout in front -> build at the back).
    const flat = new vec3(p2.x - p0.x, 0, p2.z - p0.z)
    let side = flat.length > 0.01 ? new vec3(-flat.z, 0, flat.x).normalize() : new vec3(-1, 0, 0)
    if (side.x > 0) side = side.uniformScale(-1)
    const lift = ARROW_LIFT + Math.max(0, p2.y - p0.y) * 0.12
    const p1 = p0.add(p2).uniformScale(0.5).add(new vec3(0, lift, 0)).add(side.uniformScale(4))
    const pts: vec3[] = []
    const N = 22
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
    p.so.setParentPreserveWorldTransform(this.layoutRoot)
    const t = p.so.getTransform()
    this.tweens.push({so: p.so, fromP: t.getLocalPosition(), toP: p.slotPos, fromR: t.getLocalRotation(),
      toR: p.slotRot, fromS: 1, toS: 1, t: 0, dur: 0.35, delay: 0, arc: 0})
  }

  private showMistake(got: string, want: string): void {
    this.hintText.text = `That's ${got}. Grab ${want}.`
    this.hint.enabled = true
    this.hintUntil = this.clock + HINT_SECONDS
    this.errorAudio.play(1)
    this.flashPart = this.parts.find((p) => !p.placed && p.letter === want) ?? null
    this.flashTag = this.tags.find((t) => t.letter === want) ?? null
  }

  private hideMistake(): void {
    this.hint.enabled = false
    this.hintUntil = -1
    this.setFlash(false)
    this.flashPart = null
    this.flashTag = null
  }

  private setFlash(on: boolean): void {
    if (this.flashPart) this.flashPart.visual.mainMaterial = on ? this.flashMat : this.flashPart.mat
    if (this.flashTag) this.flashTag.text.textFill.color = on ? AMBER : WHITE
  }

  private complete(): void {
    this.phase = "complete"
    this.endTime = this.clock
    this.arrow.enabled = false   // ghosts fade out in update
    this.card.enabled = false
    this.hint.enabled = false
    this.outline.enabled = false
    this.layoutRoot.enabled = false
    this.completionTime = fmtTime(this.endTime - this.startTime)
    this.completeText.text = `${this.product.short} assembled · ${this.completionTime}`
    // The parts row is gone: the finished piece moves forward into the freed floor (so it sits
    // below the completion card), stands upright (turned over if it was built upside down), turns
    // to a 3/4 view and keeps turning slowly on a turntable.
    const h = this.product.flipHeight
    const p0 = this.product.buildPos
    const p1 = p0.add(new vec3(0, Math.max(0, h), this.presentOffset()))
    this.turnBase = h > 0 ? RX(180) : Q0
    this.turnAngle = TURN_START_DEG
    const done = () => {
      this.completeCard.enabled = true
      this.turnOn = true
      if (h <= 0) this.pops.push({so: this.buildRoot, t: 0})
    }
    this.tweens.push({so: this.buildRoot, fromP: p0, toP: p1, fromR: Q0, toR: RY(TURN_START_DEG).multiply(this.turnBase),
      fromS: 1, toS: 1, t: 0, dur: h > 0 ? 1.0 : 0.8, delay: 0.35, arc: h > 0 ? 14 : 0, done})
  }

  // ─── Per-frame ──────────────────────────────────────────────────────────

  private update(dt: number): void {
    this.clock += dt
    if (this.phase === "complete" && this.turnOn) {
      this.turnAngle = (this.turnAngle + TURN_DEG_S * dt) % 360
      this.buildRoot.getTransform().setLocalRotation(RY(this.turnAngle).multiply(this.turnBase))
    }
    if (this.phase === "product") {
      // The finished piece turns slowly, tipped a little toward the user.
      this.pcAngle = (this.pcAngle + PC_SPIN_DEG_S * dt) % 360
      this.pcSpin.getTransform().setLocalRotation(RX(16).multiply(RY(this.pcAngle)))
    }
    if (this.phase === "splash" || this.phase === "chooser") {
      if (!this.areaSet) {
        this.followEye()
        this.probeFloor(dt)
      }
      // Viewfinder brackets breathe to invite the pinch.
      const k = 0.55 + 0.45 * Math.sin(this.clock * 3.2)
      this.bracketMat.mainPass.baseColor = new vec4(k, k, k, 1)
    }
    if (this.scanT >= 0) {
      this.scanT += dt
      const u = Math.min(1, this.scanT / SCAN_S)
      const z = -7 + 14 * (0.5 - 0.5 * Math.cos(u * Math.PI))
      this.scanBar.getTransform().setLocalPosition(new vec3(0, 0.35, z))
      this.bracketMat.mainPass.baseColor = new vec4(1, 1, 1, 1)
      if (u >= 1) {
        this.scanT = -1
        this.finishScan()
      }
    }
    this.updateHud(dt)

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i]
      if (tw.delay > 0) {
        tw.delay -= dt
        continue
      }
      tw.t = Math.min(1, tw.t + dt / tw.dur)
      const e = tw.t < 0.5 ? 4 * tw.t * tw.t * tw.t : 1 - Math.pow(-2 * tw.t + 2, 3) / 2
      const tr = tw.so.getTransform()
      if (tw.ctrl) {
        const u = 1 - e
        tr.setLocalPosition(tw.fromP.uniformScale(u * u).add(tw.ctrl.uniformScale(2 * u * e)).add(tw.toP.uniformScale(e * e)))
      } else {
        tr.setLocalPosition(vec3.lerp(tw.fromP, tw.toP, e).add(new vec3(0, tw.arc * Math.sin(Math.PI * e), 0)))
      }
      tr.setLocalRotation(quat.slerp(tw.fromR, tw.toR, e))
      if (tw.fromS !== 1 || tw.toS !== 1) tr.setLocalScale(vec3.one().uniformScale(tw.fromS + (tw.toS - tw.fromS) * e))
      if (tw.t >= 1) {
        this.tweens.splice(i, 1)
        if (tw.done) tw.done()
      }
    }

    // Work area outline fades in.
    if (this.outline.enabled) {
      const c = this.outlineMat.mainPass.baseColor
      const k = Math.min(0.8, c.x + dt * 1.5)
      this.outlineMat.mainPass.baseColor = new vec4(k, k, k, 1)
    }

    // Ghosts: the current one fades in and pulses (1.2 s period); finished ones fade out.
    const wave = 0.5 + 0.5 * Math.sin((this.clock / GHOST_PERIOD) * Math.PI * 2)
    const cur = this.phase === "build" ? this.step : -1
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

    // The tag of the part to grab pulses gently.
    const want = cur >= 0 ? this.product.steps[cur].letter : ""
    for (const tag of this.tags) {
      if (!tag.so.enabled || this.isTweening(tag.so)) continue
      const s = tag.letter === want ? 1 + 0.12 * wave : 1
      tag.so.getTransform().setLocalScale(vec3.one().uniformScale(s))
      if (tag !== this.flashTag) tag.text.textFill.color = tag.letter === want ? vec4.lerp(WHITE, CYAN, wave) : WHITE
    }

    if (this.arrow.enabled && this.arrowAlpha < 1) {
      this.arrowAlpha = Math.min(1, this.arrowAlpha + dt / ARROW_FADE_S)
      const k = this.arrowAlpha * this.arrowAlpha * (3 - 2 * this.arrowAlpha)
      this.arrowMat.mainPass.baseColor = new vec4(k, k, k, 1)
    }

    // Hover highlight: the targeted part brightens toward cyan; the part to pick next pulses.
    const active = cur >= 0 ? this.parts.find((p) => !p.placed && p.letter === want) ?? null : null
    for (const p of this.parts) {
      const target = p.hover > 0 && this.phase === "build" && !p.placed ? 1 : 0
      if (p.hl !== target) p.hl = target > p.hl ? Math.min(1, p.hl + dt * 8) : Math.max(0, p.hl - dt * 5)
      const g = Math.max(p.hl, p === active ? 0.6 * wave : 0)
      if (Math.abs(g - p.glow) < 0.01) continue
      p.glow = g
      p.mat.mainPass.baseColor = new vec4(1 + HOVER_TINT.x * g, 1 + HOVER_TINT.y * g, 1 + HOVER_TINT.z * g, 1)
    }

    // First-time hint fades in on step 1 and out after the first placement.
    if (this.pinchHint.enabled) {
      const show = this.phase === "build" && !this.pinchHintDone ? 1 : 0
      this.pinchHintAlpha = Math.min(1, Math.max(0, this.pinchHintAlpha + Math.sign(show - this.pinchHintAlpha) * dt / 0.5))
      const k = this.pinchHintAlpha * 0.9
      this.pinchHintText.textFill.color = new vec4(k, k, k, this.pinchHintAlpha)
      if (show === 0 && this.pinchHintAlpha <= 0) this.pinchHint.enabled = false
    }

    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]
      p.t = Math.min(1, p.t + dt / POP_S)
      const s = 1 + POP_AMOUNT * Math.sin(p.t * Math.PI) * (1 - p.t * 0.5)
      p.so.getTransform().setLocalScale(vec3.one().uniformScale(p.t >= 1 ? 1 : s))
      if (p.t >= 1) this.pops.splice(i, 1)
    }

    if (this.hintUntil > 0) {
      if (this.clock >= this.hintUntil && !this.wrongHeld) this.hideMistake()
      else this.setFlash(Math.floor(this.clock / 0.25) % 2 === 0)
    }
  }

  private isTweening(so: SceneObject): boolean {
    return this.tweens.some((t) => t.so === so)
  }

  /**
   * Follow card: top of the view, ~1 m out. It always keeps its height in the view (pitch follows
   * smoothly) and only swings sideways once the head has turned past a dead zone.
   */
  private updateHud(dt: number): void {
    const ct = this.cam.getTransform()
    const o = ct.getWorldPosition()
    const f = ct.getWorldRotation().multiplyVec3(new vec3(0, 0, -1))
    const hl = Math.sqrt(f.x * f.x + f.z * f.z)
    const camYaw = hl > 0.001 ? Math.atan2(f.x, -f.z) : this.hudYaw
    const goalPitch = Math.atan2(f.y, hl) + deg(HUD_PITCH_DEG)
    let dy = camYaw - this.hudYawGoal
    while (dy > Math.PI) dy -= 2 * Math.PI
    while (dy < -Math.PI) dy += 2 * Math.PI
    if (!this.hudInit) {
      this.hudInit = true
      this.hudYaw = this.hudYawGoal = camYaw
      this.hudPitch = goalPitch
    } else {
      if (Math.abs(dy) > deg(HUD_DEADZONE_DEG)) this.hudYawGoal = camYaw
      const k = 1 - Math.exp(-dt * HUD_RATE)
      let d = this.hudYawGoal - this.hudYaw
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      this.hudYaw += d * k
      this.hudPitch += (goalPitch - this.hudPitch) * k
    }
    const dir = new vec3(Math.sin(this.hudYaw) * Math.cos(this.hudPitch), Math.sin(this.hudPitch),
      -Math.cos(this.hudYaw) * Math.cos(this.hudPitch))
    const t = this.hud.getTransform()
    t.setWorldPosition(o.add(dir.uniformScale(HUD_DIST)))
    t.setWorldRotation(facing(dir.uniformScale(-1)))
  }

  // ─── Test hooks ─────────────────────────────────────────────────────────

  getState(): FlatpackState {
    const steps = this.product.steps
    const building = this.phase === "build"
    const cur = building && this.step < steps.length ? steps[this.step] : null
    const instr = this.instructionText ? this.instructionText.text : ""
    const done = this.phase === "complete" && this.parts.length > 0
    return {
      phase: this.phase,
      product: this.product.id,
      productTitle: this.product.title,
      placed: this.phase === "inventory" || this.phase === "build" || this.phase === "complete",
      step: this.step,
      totalSteps: steps.length,
      complete: done,
      counterText: this.counterText.text,
      instructionText: instr,
      instructionWords: instr.trim().length ? instr.trim().split(/\s+/).length : 0,
      ghostVisible: !!cur && this.ghosts[this.step].isEnabledInHierarchy,
      ghostType: cur ? cur.letter : "",
      ghostPulseScale: this.ghostScale,
      arrowVisible: this.arrow.isEnabledInHierarchy,
      trayVisible: this.parts.some((p) => !p.placed && p.so.isEnabledInHierarchy),
      reticleVisible: this.phase === "splash" || this.phase === "chooser",
      boxVisible: this.box.isEnabledInHierarchy,
      boxLabelText: this.boxLabelName.text,
      splashVisible: this.splash.isEnabledInHierarchy,
      chooserVisible: this.chooser.isEnabledInHierarchy,
      inventoryCardVisible: this.invCard.isEnabledInHierarchy,
      scanCount: this.scanCount,
      mistakeVisible: this.hint.isEnabledInHierarchy,
      mistakeText: this.hintText.text,
      flashingPart: this.flashPart ? this.flashPart.name : "",
      flashingTag: this.flashTag ? this.flashTag.letter : "",
      pulsingTag: cur ? cur.letter : "",
      clickCount: this.clickCount,
      lastClickStep: this.lastClickStep,
      completionVisible: this.completeCard.isEnabledInHierarchy,
      completionText: done ? `${this.product.short} assembled` : "",
      completionCardText: this.completeText.text,
      totalTimeText: this.completionTime,
      placedParts: this.parts.filter((p) => p.placed).map((p) => p.name),
      pinchHintVisible: this.pinchHint.isEnabledInHierarchy && this.pinchHintAlpha > 0.05,
      pinchHintText: this.pinchHintText.text,
      hoveredParts: this.parts.filter((p) => p.hover > 0 && !p.placed).map((p) => p.name),
      hoverHighlight: this.parts.reduce((m, p) => Math.max(m, p.placed ? 0 : p.hl), 0),
      productCardVisible: this.productCard.isEnabledInHierarchy,
      productCardTitle: this.pcTitle.text,
      productCardSize: this.pcSize.text,
      productCardInfo: [this.pcInfo1.text, this.pcInfo2.text],
      productCardTools: this.pcTools.text,
      productModelVisible: this.pcMesh.isEnabledInHierarchy && this.pcMeshVisual.mesh !== null,
      stepToolVisible: this.stepToolIcon.isEnabledInHierarchy,
      stepToolText: building && cur && cur.tool ? TOOL_NAMES[cur.tool] : "",
      stepFooterText: this.stepFooter.isEnabledInHierarchy ? this.stepFooterText.text : "",
    }
  }

  /** What's in the box: one entry per letter. */
  getInventory(): InventoryEntry[] {
    return this.tags.map((t) => ({
      letter: t.letter,
      qty: this.remaining(t),
      tagText: t.text.text,
      tagVisible: t.so.isEnabledInHierarchy,
      parts: this.parts.filter((p) => p.letter === t.letter).map((p) => p.name),
    }))
  }

  getProductDef(id?: string): ProductDef {
    return PRODUCTS.find((p) => p.id === (id ?? this.product.id)) as ProductDef
  }

  getPartNames(): string[] {
    return this.parts.map((p) => p.name)
  }

  getGhostWorldPosition(): vec3 {
    return this.phase === "build" && this.step < this.ghosts.length
      ? this.ghosts[this.step].getTransform().getWorldPosition() : vec3.zero()
  }

  /** A build-local point in world space. */
  getBuildWorldPoint(p: vec3): vec3 {
    return this.buildRoot.getTransform().getWorldTransform().multiplyPoint(p)
  }

  getTargetWorldPosition(stepIndex: number): vec3 {
    return this.buildRoot.getTransform().getWorldTransform().multiplyPoint(this.product.steps[stepIndex].pos)
  }

  getTargetWorldRotation(stepIndex: number): quat {
    return this.buildRoot.getTransform().getWorldRotation().multiply(this.product.steps[stepIndex].rot)
  }

  getPartWorldRotation(name: string): quat {
    const p = this.parts.find((x) => x.name === name)
    return p ? p.so.getTransform().getWorldRotation() : quat.quatIdentity()
  }

  getPartWorldPosition(name: string): vec3 {
    const p = this.parts.find((x) => x.name === name)
    return p ? p.so.getTransform().getWorldPosition() : vec3.zero()
  }

  getMatWorldPosition(): vec3 {
    return this.areaRoot.getTransform().getWorldPosition()
  }

  getBoxWorldPosition(): vec3 {
    return this.box.getTransform().getWorldPosition()
  }

  getFloorY(): number {
    return this.floorY
  }

  /** Centre of the parts still in the layout, in world space. */
  getTrayWorldPosition(): vec3 {
    const left = this.parts.filter((p) => !p.placed)
    if (!left.length) return this.layoutRoot.getTransform().getWorldPosition()
    let s = vec3.zero()
    for (const p of left) s = s.add(p.so.getTransform().getWorldPosition())
    return s.uniformScale(1 / left.length)
  }

  /** Layout centre in the area frame: x < 0 is left of the area centre as seen by the user. */
  getTrayInMatFrame(): vec3 {
    return this.areaRoot.getTransform().getInvertedWorldTransform().multiplyPoint(this.getTrayWorldPosition())
  }

  getCameraWorldPosition(): vec3 {
    return this.cam.getTransform().getWorldPosition()
  }

  /** Horizontal unit direction the eye looks along (cameras look down their local -Z). */
  getCameraForward(): vec3 {
    const b = this.cam.getTransform().back
    return new vec3(b.x, 0, b.z).normalize()
  }

  /** Build position in the area frame (x < 0 is the user's left). */
  getBuildInMatFrame(): vec3 {
    return this.areaRoot.getTransform().getInvertedWorldTransform()
      .multiplyPoint(this.buildRoot.getTransform().getWorldPosition())
  }

  /**
   * World-space bounding-box corners of the finished piece (every ghost sits at a final part
   * pose) and of every part still in the layout: what must fit in one field of view.
   */
  /** World-space bounding-box corners of a render mesh. */
  private meshCorners(rmv: RenderMeshVisual): vec3[] {
    const out: vec3[] = []
    const m = rmv.getTransform().getWorldTransform()
    const lo = rmv.mesh.aabbMin, hi = rmv.mesh.aabbMax
    for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) for (const z of [lo.z, hi.z]) {
      out.push(m.multiplyPoint(new vec3(x, y, z)))
    }
    return out
  }

  /** Corners of the ghost of a step. */
  getGhostCorners(stepIndex: number): vec3[] {
    return this.meshCorners(this.ghosts[stepIndex].getComponent("Component.RenderMeshVisual") as RenderMeshVisual)
  }

  /** Corners of a part (wherever it is: layout, flight or build). */
  getPartCorners(name: string): vec3[] {
    const p = this.parts.find((x) => x.name === name)
    return p ? this.meshCorners(p.visual) : []
  }

  /** Corners of every placed part (the finished piece at completion). */
  getBuiltCorners(): vec3[] {
    return this.parts.filter((p) => p.placed).flatMap((p) => this.meshCorners(p.visual))
  }

  /** Arrow polyline extent (corners of the arrow mesh) while it is shown. */
  getArrowCorners(): vec3[] {
    return this.arrow.enabled ? this.meshCorners(this.arrowVisual) : []
  }

  /** Eye-relative angles (deg) of a world point: x right, y up from the centre of the view. */
  getEyeAngles(q: vec3): vec2 {
    return this.eyeAngles(this.cam.getTransform().getInvertedWorldTransform(), q)
  }

  /** The part to pick next (null when none). */
  getActivePartName(): string {
    if (this.phase !== "build") return ""
    const want = this.product.steps[this.step].letter
    const p = this.parts.find((x) => !x.placed && x.letter === want)
    return p ? p.name : ""
  }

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
    for (const p of this.parts) if (!p.placed) corners(p.visual)
    return out
  }

  // ─── Input wiring ───────────────────────────────────────────────────────

  private bindInput(): void {
    const li = this.boxLabel.getComponent(Interactable.getTypeName()) as Interactable
    // Scan on release so the pinch completes before the label hides.
    li.onTriggerEnd.add(() => this.scanBox())
    try {
      const hands = HandInputData.getInstance()
      for (const h of ["left", "right"] as const) hands.getHand(h).onPinchDown.add(() => (this.lastPinchAt = this.clock))
    } catch (e) {
      // No hand tracking (e.g. mouse-only preview): poke presses then never count; rays still do.
    }
  }
}
