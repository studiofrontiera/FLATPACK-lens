import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {CompletionScenario} from "./CompletionScenario"
import {DoneHoverPinchScenario} from "./DoneHoverPinchScenario"
import {GhostAtTargetScenario} from "./GhostAtTargetScenario"
import {PlacementScenario} from "./PlacementScenario"
import {StepAdvanceCorrectPartScenario} from "./StepAdvanceCorrectPartScenario"
import {StepAdvanceDoneScenario} from "./StepAdvanceDoneScenario"
import {TrayPartsVisibleScenario} from "./TrayPartsVisibleScenario"
import {WrongPartScenario} from "./WrongPartScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "flatpack-surface-placement", typename: PlacementScenario.getTypeName()},
    {id: "flatpack-step-advance-done", typename: StepAdvanceDoneScenario.getTypeName()},
    {id: "flatpack-step-advance-correct-part", typename: StepAdvanceCorrectPartScenario.getTypeName()},
    {id: "flatpack-ghost-at-target", typename: GhostAtTargetScenario.getTypeName()},
    {id: "flatpack-wrong-part-mistake", typename: WrongPartScenario.getTypeName()},
    {id: "flatpack-completion-total-time", typename: CompletionScenario.getTypeName()},
    {id: "flatpack-done-hover-then-pinch", typename: DoneHoverPinchScenario.getTypeName()},
    {id: "flatpack-tray-parts-visible", typename: TrayPartsVisibleScenario.getTypeName()},
  ]
}
