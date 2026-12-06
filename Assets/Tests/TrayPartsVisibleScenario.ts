// Floor layout (all three products): from the user's eye, the centre of every part still in the tray is unobstructed
// (the first collider on the eye -> part-centre ray is the part itself), at every step.
// (Demo bug: the shelf hid the tabletop's centre and the front leg hid the back leg, so a ray
// grab or pinch could not reach them.)
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

function firstHit(start: vec3, end: vec3): Promise<SceneObject | null> {
  return new Promise((resolve) => {
    const probe = Physics.createGlobalProbe()
    probe.rayCast(start, end, (hit) => resolve(hit ? hit.collider.getSceneObject() : null))
  })
}

@component
export class TrayPartsVisibleScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    const blocked: string[] = []
    let checks = 0
    for (const id of ["table", "stool", "shelf"]) {
      if (id === "table") await it.begin("table")
      else {
        await it.buildAnother()
        await it.begin(id)
      }
      const names = c.getPartNames()
      const total = c.getState().totalSteps
      for (let step = 0; step < total; step++) {
        const s = c.getState()
        expect(s.step).toBe(step)
        const eye = c.getCameraWorldPosition()
        for (const name of names) {
          if (s.placedParts.includes(name)) continue
          const centre = c.getPartWorldPosition(name)
          // Run the ray a little past the centre so it reaches the part's own collider.
          const end = centre.add(centre.sub(eye).normalize().uniformScale(3))
          const hit = await firstHit(eye, end)
          checks++
          const ok = hit !== null && hit.name === `FP_Part_${name}`
          if (!ok) blocked.push(`${id} step ${step + 1}: ${name} blocked by ${hit ? hit.name : "nothing"}`)
        }
        await it.pressDone()
      }
      await sleep(1800)
    }
    print(`[FLATPACK-LEAF] layout visibility: ${checks} checks, ${blocked.length} blocked ${blocked.join("; ")}`)
    expect(checks).toBeGreaterThan(60)
    expect(blocked.length).toBe(0)
  }
}
