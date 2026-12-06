// "What's in the box", every product: one tag per part kind, letters unique, the quantity on
// the tag matches the parts laid out and the product definition ("B ×4"; a single part just "A").
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class InventoryLettersScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    for (const id of ["table", "stool", "shelf"]) {
      if (id === "table") await it.scanBox()
      else await it.choose(id)
      const s = c.getState()
      expect(s.product).toBe(id)
      expect(s.inventoryCardVisible).toBe(true)
      const def = c.getProductDef()
      const inv = c.getInventory()
      const letters = inv.map((e) => e.letter)
      expect(new Set(letters).size).toBe(letters.length)
      expect(letters.length).toBe(def.kinds.length)
      for (const k of def.kinds) {
        const e = inv.find((x) => x.letter === k.letter)
        if (!e) throw new Error(`${id}: no tag for ${k.letter}`)
        expect(e.qty).toBe(k.qty)
        expect(e.tagVisible).toBe(true)
        expect(e.tagText).toBe(k.qty > 1 ? `${k.letter} ×${k.qty}` : k.letter)
        // Parts on the floor with that letter (a hardware group is one lettered bag).
        expect(e.parts.length).toBeGreaterThan(0)
        expect(def.slots.filter((x) => x.letter === k.letter).length).toBe(e.parts.length)
      }
      print(`[FLATPACK-LEAF] inventory ${id}: ${inv.map((e) => e.tagText).join(", ")}`)
      await it.start()
      await it.finishWithDone()
      await it.buildAnother()
    }
  }
}
