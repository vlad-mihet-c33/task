// ScenarioDto is not in the PDF spec — added to support scenario selection in the UI.
export interface ScenarioDto {
  id: string;
  name: string;
  description: string;
  tradeOrderIds: string[];
}
