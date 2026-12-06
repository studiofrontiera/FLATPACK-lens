// v4 detail: pre-drilled holes sit exactly where the next part goes, so "this goes here" reads on
// the board. For every product, each fastener (leg stud, bolt, dowel) in its assembled pose lands
// on a hole of the part it goes into, and the ghost shown for that step is at that pose.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {PRODUCTS} from "../Scripts/FlatpackController"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class HolesLineUpScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    for (const def of PRODUCTS) {
      const kindOf = (l: string) => def.kinds.find((k) => k.letter === l)
      // Holes of every part in the assembled pose (build-local).
      const holes: vec3[] = []
      for (const s of def.steps) {
        for (const h of kindOf(s.letter)?.holes ?? []) holes.push(s.pos.add(s.rot.multiplyVec3(h.pos)))
      }
      // Fastener points: a leg's stud base, each bolt / dowel centre.
      const pts: {what: string, p: vec3}[] = []
      def.steps.forEach((s, i) => {
        const k = kindOf(s.letter)
        if (!k) return
        if (k.stud) pts.push({what: `step ${i + 1} ${k.letter} stud`, p: s.pos.add(s.rot.multiplyVec3(new vec3(0, -k.dims.y / 2, 0)))})
        if (k.pegs) {
          for (const c of k.pegs.build) pts.push({what: `step ${i + 1} ${k.letter} peg`, p: s.pos.add(s.rot.multiplyVec3(c))})
        }
      })
      expect(pts.length).toBeGreaterThan(3)
      let worst = 0
      for (const f of pts) {
        let best = 1e9
        for (const h of holes) best = Math.min(best, f.p.distance(h))
        worst = Math.max(worst, best)
        if (best >= 1) print(`[FLATPACK-LEAF] ${def.id} ${f.what} at ${f.p.toString()} is ${best.toFixed(2)} cm from a hole`)
        expect(1).toBeGreaterThan(best)
      }
      print(`[FLATPACK-LEAF] holes ${def.id}: ${pts.length} fasteners, ${holes.length} holes, worst ${worst.toFixed(2)} cm`)
    }

    // And in the running lens: the leg ghost of step 2 stands on a hole of the placed tabletop.
    const c = fp()
    const it = new FlatpackLeafInteractor()
    await it.begin("table")
    await it.pressDone()
    const def = c.getProductDef()
    const top = def.kinds[0]
    const s0 = def.steps[0], s1 = def.steps[1]
    const ghostFoot = c.getGhostWorldPosition().sub(new vec3(0, def.kinds[1].dims.y / 2, 0))
    let best = 1e9
    for (const h of top.holes ?? []) {
      const hw = c.getBuildWorldPoint(s0.pos.add(s0.rot.multiplyVec3(h.pos)))
      best = Math.min(best, hw.distance(ghostFoot))
    }
    print(`[FLATPACK-LEAF] step 2 leg ghost foot is ${best.toFixed(2)} cm from a tabletop hole (${s1.text})`)
    expect(1).toBeGreaterThan(best)
  }
}
