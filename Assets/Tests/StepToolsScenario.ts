// v4 tools on the steps, every product: a step that needs a tool shows a small tool icon and its
// name ("Allen key") on the card, with the step's short tip; steps without a tool show no icon
// (a tip alone reads "Tip: ..."). Every tool a step uses is listed on the product card.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {TOOL_NAMES} from "../Scripts/FlatpackController"
import {FlatpackLeafInteractor, fp} from "./FlatpackLeafInteractor"

@component
export class StepToolsScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const c = fp()
    const it = new FlatpackLeafInteractor()

    for (const id of ["table", "stool", "shelf"]) {
      await it.begin(id)
      const def = c.getProductDef()
      let toolSteps = 0
      for (let i = 0; i < def.steps.length; i++) {
        const st = def.steps[i]
        const s = c.getState()
        expect(s.step).toBe(i)
        if (st.tool) {
          toolSteps++
          const name = TOOL_NAMES[st.tool]
          expect(s.stepToolVisible).toBe(true)
          expect(s.stepToolText).toBe(name)
          expect(s.stepFooterText).toBe(st.tip ? `${name} · ${st.tip}` : name)
          // The product card lists that tool.
          expect(def.tools.some((t) => t.label.startsWith(name))).toBe(true)
          print(`[FLATPACK-LEAF] ${id} step ${i + 1} "${s.instructionText}": ${s.stepFooterText}`)
        } else {
          expect(s.stepToolVisible).toBe(false)
          expect(s.stepToolText).toBe("")
          expect(s.stepFooterText).toBe(st.tip ? `Tip: ${st.tip}` : "")
        }
        if (st.tip) expect(st.tip.split(/\s+/).length).toBeLessThan(7)
        // One line on the card: longer instructions wrap into the tool / tip footer.
        expect(st.text.length).toBeLessThan(29)
        expect(s.stepFooterText.length).toBeLessThan(40)
        await it.pressDone()
      }
      // Each product has at least one step that names its tool.
      expect(toolSteps).toBeGreaterThan(0)
      await sleep(1800)
      expect(c.getState().complete).toBe(true)
      await it.buildAnother()
    }
  }
}
