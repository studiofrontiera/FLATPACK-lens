// Scan stand-in: the splash shows a flat-pack box with a labelled code; pinching the label
// "scans" it (sweep + chime) and the parts of the product printed on the label come out of the box.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class ScanStandInScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    const s0 = c.getState()
    expect(s0.phase).toBe("splash")
    expect(s0.splashVisible).toBe(true)
    expect(s0.boxVisible).toBe(true)
    expect(s0.scanCount).toBe(0)
    expect(s0.inventoryCardVisible).toBe(false)
    expect(s0.trayVisible).toBe(false)
    // The label names the product; the stand-in is spelled out on the splash.
    const def = c.getProductDef()
    expect(s0.boxLabelText.includes(def.boxName)).toBe(true)
    expect(findSceneObjectByName("FP_ScanHint").isEnabledInHierarchy).toBe(true)

    // Pinch the label: the scan sweep runs first...
    await it.press("FP_BoxLabel", 150)
    const s1 = c.getState()
    expect(s1.phase).toBe("scanning")
    expect(findSceneObjectByName("FP_ScanSweep").isEnabledInHierarchy).toBe(true)
    expect(s1.splashVisible).toBe(false)

    // ...then the product card (the whole product at a glance), not yet the parts...
    await it.waitPhase("product")
    const sp = c.getState()
    expect(sp.productCardVisible).toBe(true)
    expect(sp.productCardTitle).toBe(def.title)
    expect(sp.inventoryCardVisible).toBe(false)
    expect(sp.trayVisible).toBe(false)

    // ...then "What's in the box": parts laid out, every tag shown, the inventory card.
    await it.openBox()
    const s2 = c.getState()
    expect(s2.productCardVisible).toBe(false)
    print(`[FLATPACK-LEAF] scan: label "${s0.boxLabelText}" -> ${s2.product}, scans ${s2.scanCount}`)
    expect(s2.scanCount).toBe(1)
    expect(s2.product).toBe(def.id)
    expect(s2.inventoryCardVisible).toBe(true)
    expect(s2.trayVisible).toBe(true)
    expect(s2.boxVisible).toBe(false)
    expect(findSceneObjectByName("FP_ScanSweep").isEnabledInHierarchy).toBe(false)
    for (const e of c.getInventory()) expect(e.tagVisible).toBe(true)
    for (const n of c.getPartNames()) {
      expect(findSceneObjectByName(`FP_Part_${n}`).isEnabledInHierarchy).toBe(true)
    }
    // The card's Start begins step 1.
    await it.start()
    expect(c.getState().counterText).toBe(`Step 1/${def.steps.length}`)
  }
}
