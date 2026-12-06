// v4 product card, every product: right after the scan, one card with the whole product: a turning
// 3D preview, name, real W × D × H (measured from the assembled geometry, inside the owner's
// targets), material, weight, time, "1 person" and the tools ("Allen key 4 mm · included").
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {productSize} from "../Scripts/FlatpackController"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

// Realistic targets (cm), W × D × H, with a tolerance.
const TARGET: {[id: string]: [number, number, number, number]} = {
  table: [45, 45, 50, 3],
  stool: [34, 34, 45, 3],
  shelf: [60, 25, 90, 4],
}

@component
export class ProductCardScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    for (const id of ["table", "stool", "shelf"]) {
      if (id === "table") await it.press("FP_BoxLabel", 100)
      else {
        if (c.getState().phase === "splash") await it.press("FP_ChooseButton", 500)
        await it.waitPhase("chooser")
        await it.press(`FP_Choose_${id}`, 100)
      }
      await it.waitPhase("product")
      await sleep(600)
      const s = c.getState()
      const def = c.getProductDef()
      expect(def.id).toBe(id)
      expect(s.productCardVisible).toBe(true)
      expect(s.inventoryCardVisible).toBe(false)
      expect(s.trayVisible).toBe(false)
      expect(s.productCardTitle).toBe(def.title)

      // Size: the card shows the real assembled size, and it is a realistic piece of furniture.
      const sz = productSize(def)
      const r = (v: number) => Math.round(v)
      expect(s.productCardSize).toBe(`${r(sz.x)} × ${r(sz.z)} × ${r(sz.y)} cm`)
      const [w, d, h, tol] = TARGET[id]
      print(`[FLATPACK-LEAF] card ${id}: "${s.productCardTitle}" ${s.productCardSize} | ${s.productCardInfo.join(" | ")} | ${s.productCardTools}`)
      expect(tol).toBeGreaterThan(Math.abs(sz.x - w))
      expect(tol).toBeGreaterThan(Math.abs(sz.z - d))
      expect(tol).toBeGreaterThan(Math.abs(sz.y - h))

      // Material + weight, time + one person.
      expect(s.productCardInfo[0]).toBe(`${def.material} · ${def.weightKg} kg`)
      expect(s.productCardInfo[1]).toBe(`${def.minutes} min · 1 person`)
      // Tools, each with whether it is in the box.
      expect(def.tools.length).toBeGreaterThan(0)
      for (const t of def.tools) {
        expect(s.productCardTools.includes(`${t.label} · ${t.included ? "included" : "not included"}`)).toBe(true)
      }

      // The finished piece turns slowly on the card.
      expect(s.productModelVisible).toBe(true)
      const spin = findSceneObjectByName("FP_ProductModel").getChild(0).getTransform()
      const r0 = spin.getLocalRotation()
      await sleep(700)
      const r1 = spin.getLocalRotation()
      expect(Math.abs(r0.dot(r1))).toBeLessThan(0.9999)

      // The big button leads to "What's in the box".
      expect(findSceneObjectByName("FP_BoxButton").isEnabledInHierarchy).toBe(true)
      await it.openBox()
      expect(c.getState().productCardVisible).toBe(false)
      expect(c.getState().inventoryCardVisible).toBe(true)
      await it.start()
      await it.finishWithDone()
      await it.buildAnother()
    }
  }
}
