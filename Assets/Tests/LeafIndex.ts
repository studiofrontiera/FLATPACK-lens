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
import {ScanStandInScenario} from "./ScanStandInScenario"
import {InventoryLettersScenario} from "./InventoryLettersScenario"
import {TableFullBuildScenario} from "./TableFullBuildScenario"
import {StoolFullBuildScenario} from "./StoolFullBuildScenario"
import {ShelfFullBuildScenario} from "./ShelfFullBuildScenario"
import {BuildAnotherScenario} from "./BuildAnotherScenario"
import {TapToPlaceScenario} from "./TapToPlaceScenario"
import {WrongPartTapScenario} from "./WrongPartTapScenario"
import {PinchHintScenario} from "./PinchHintScenario"
import {ProductCardScenario} from "./ProductCardScenario"
import {StepToolsScenario} from "./StepToolsScenario"
import {HolesLineUpScenario} from "./HolesLineUpScenario"
import {StepFovScenario} from "./StepFovScenario"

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
    {id: "flatpack-scan-stand-in", typename: ScanStandInScenario.getTypeName()},
    {id: "flatpack-inventory-letters", typename: InventoryLettersScenario.getTypeName()},
    {id: "flatpack-table-full-build", typename: TableFullBuildScenario.getTypeName()},
    {id: "flatpack-stool-full-build", typename: StoolFullBuildScenario.getTypeName()},
    {id: "flatpack-shelf-full-build", typename: ShelfFullBuildScenario.getTypeName()},
    {id: "flatpack-build-another", typename: BuildAnotherScenario.getTypeName()},
    {id: "flatpack-tap-to-place", typename: TapToPlaceScenario.getTypeName()},
    {id: "flatpack-wrong-part-tap", typename: WrongPartTapScenario.getTypeName()},
    {id: "flatpack-pinch-hint", typename: PinchHintScenario.getTypeName()},
    {id: "flatpack-product-card", typename: ProductCardScenario.getTypeName()},
    {id: "flatpack-step-tools", typename: StepToolsScenario.getTypeName()},
    {id: "flatpack-holes-line-up", typename: HolesLineUpScenario.getTypeName()},
    {id: "flatpack-step-fov", typename: StepFovScenario.getTypeName()},
  ]
}
