// Full stool build: ghost at target every step, correct-part drop advances, completion with time.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {fullBuild} from "./FullBuildFlow"

@component
export class StoolFullBuildScenario extends Scenario {
  async run(): Promise<void> {
    await fullBuild("stool")
  }
}
