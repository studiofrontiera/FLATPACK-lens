// Per product: every step shows the ghost on its target, a card with "Step N/M" and <= 8 words,
// the arrow, and the matching tag pulsing; dropping the right lettered part (a real
// InteractionKit grab, move and release) advances; the end shows the completion card with time.
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

export async function fullBuild(id: string): Promise<void> {
  await sleep(1500)
  const c = fp()
  const it = new FlatpackLeafInteractor()
  await it.begin(id)
  const def = c.getProductDef()
  expect(def.id).toBe(id)
  const total = c.getState().totalSteps
  expect(total).toBe(def.steps.length)
  expect(total).toBeGreaterThan(4)
  expect(8).toBeGreaterThan(total)

  for (let i = 0; i < total; i++) {
    await sleep(300)
    const s = c.getState()
    expect(s.step).toBe(i)
    expect(s.ghostVisible).toBe(true)
    expect(s.arrowVisible).toBe(true)
    expect(s.counterText).toBe(`Step ${i + 1}/${total}`)
    expect(s.instructionWords).toBeGreaterThan(0)
    expect(9).toBeGreaterThan(s.instructionWords)
    // The instruction names the part by its letter, and that tag pulses.
    expect(s.instructionText.includes(` ${s.ghostType}`)).toBe(true)
    expect(s.pulsingTag).toBe(s.ghostType)
    const d = c.getGhostWorldPosition().distance(c.getTargetWorldPosition(i))
    expect(0.5).toBeGreaterThan(d)

    const name = it.partFor(s.ghostType)
    const released = await it.dragPartTo(name, () => c.getGhostWorldPosition(), 4000)
    await sleep(700)
    const s1 = c.getState()
    if (s1.step !== i + 1) {
      const eye = c.getCameraWorldPosition(), p = released, g = c.getTargetWorldPosition(i)
      const ray = p.sub(eye).normalize(), off = g.sub(p), along = off.dot(ray)
      print(`[FLATPACK-LEAF] miss: ${name} at ${p.toString()} ghost ${g.toString()} perp=${off.sub(ray.uniformScale(along)).length.toFixed(1)} along=${along.toFixed(1)}`)
    }
    print(`[FLATPACK-LEAF] ${id} step ${i + 1}/${total} "${s.instructionText}": dropped ${name} -> step ${s1.step}`)
    expect(s1.step).toBe(i + 1)
    expect(s1.placedParts.includes(name)).toBe(true)
    expect(s1.clickCount).toBe(s.clickCount + 1)
    expect(s1.mistakeVisible).toBe(false)
    expect(1).toBeGreaterThan(c.getPartWorldPosition(name).distance(c.getTargetWorldPosition(i)))
  }

  await sleep(1800)
  const f = c.getState()
  expect(f.complete).toBe(true)
  expect(f.completionVisible).toBe(true)
  expect(f.completionText).toBe(`${def.short} assembled`)
  expect(/^\d\d:\d\d$/.test(f.totalTimeText)).toBe(true)
  expect(f.totalTimeText === "00:00").toBe(false)
  expect(f.completionCardText).toBe(`${def.short} assembled · ${f.totalTimeText}`)
  expect(f.placedParts.length).toBe(c.getPartNames().length)
  print(`[FLATPACK-LEAF] ${id} complete: "${f.completionCardText}"`)
}
