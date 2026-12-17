import type { EnergyTariffOverrides } from "../../../services/energyTariffService";
import type { CostField, CostInputs } from "../services/packageCosts";
/**
 * State and action types for the Home Renovation Assistant wizard.
 *
 * Domain types (BuildingInfo, EstimationResult, etc.) are defined in
 * src/types/renovation.ts and re-exported here for backward compatibility.
 *
 * TBD INTEGRATION NOTES
 * =====================
 * The following integrations are pending finalization (verify shapes against service repos):
 * - [ ] Forecasting API: BuildingInfo -> BuildingPayload mapping
 * - [ ] Technical API: MCDA pillar endpoint integration
 */

import type {
  BreakEvenEstimate,
  BuildingInfo,
  FinancialResults,
  FinancingType,
  FundingOptions,
  IncentiveDetails,
  LoanDetails,
  MCDARankingResult,
  MeasureCost,
  RenovationPackage,
  RenovationMeasureId,
  RenovationScenario,
  RenovationSelections,
  ScenarioId,
  EstimationResult,
} from "../../../types/renovation";

// Re-export all shared domain types for backward compatibility
export type {
  BuildingInfo,
  EstimationResult,
  FinancialResults,
  FinancingType,
  FundingOptions,
  MCDARankingResult,
  PercentileData,
  RenovationPackage,
  RenovationMeasureId,
  RenovationScenario,
  RenovationSelections,
  ScenarioId,
} from "../../../types/renovation";

/** How far the user takes the analysis; applies to every selected package. */
export type AnalysisLevel = "break-even" | "assessment";

// ─────────────────────────────────────────────────────────────────────────────
// Complete State Shape
// ─────────────────────────────────────────────────────────────────────────────

export interface HomeAssistantState extends CostInputs {
  // Wizard control
  currentStep: 0 | 1 | 2;

  // Screen 1 data
  building: BuildingInfo;

  // Screen 1 -> 2 results
  estimation: EstimationResult | null;

  // Screen 2 selections
  renovation: RenovationSelections;
  funding: FundingOptions;
  gasTariffOverrideEurPerKwh: number | null;
  electricityTariffOverrideEurPerKwh: number | null;
  suggestedPackages: RenovationPackage[];
  selectedPackageIds: string[];
  analysisLevel: AnalysisLevel;
  /** Set when the home changes after the user typed a cost. */
  quotesNeedReview: boolean;

  // Screen 3 results
  scenarios: RenovationScenario[];
  financialResults: Record<ScenarioId, FinancialResults>; // keyed by scenario ID
  /** Filled by the break-even analysis instead of `financialResults`. */
  breakEvenEstimates: Record<ScenarioId, BreakEvenEstimate>;
  selectedPersona: string;
  mcdaRanking: MCDARankingResult[] | null;

  // Loading states
  isEstimating: boolean;
  isEvaluating: boolean;
  isRanking: boolean;

  // Error state
  error: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Action Types
// ─────────────────────────────────────────────────────────────────────────────

export type HomeAssistantAction =
  // Navigation
  | { type: "SET_STEP"; step: 0 | 1 | 2 }
  | { type: "NEXT_STEP" }
  | { type: "PREV_STEP" }

  // Building info updates
  | { type: "SET_BUILDING"; building: Partial<BuildingInfo> }
  /** Reset building to its initial empty state. */
  | { type: "RESET_BUILDING" }

  // Estimation
  | { type: "START_ESTIMATION" }
  | { type: "SET_ESTIMATION"; result: EstimationResult }
  | { type: "ESTIMATION_ERROR"; error: string }

  // Renovation measure selections
  | { type: "TOGGLE_MEASURE"; measureId: RenovationMeasureId }
  | {
      type: "SET_SUGGESTED_PACKAGES";
      packages: RenovationPackage[];
    }
  | { type: "TOGGLE_PACKAGE"; packageId: string }
  /** A null value removes the typed amount. */
  | {
      type: "SET_MEASURE_QUOTE";
      measureId: RenovationMeasureId;
      field: CostField;
      value: number | null;
    }
  | {
      type: "SET_PACKAGE_QUOTE";
      packageId: string;
      field: CostField;
      value: number | null;
    }
  | {
      type: "SET_PACKAGE_COST_ESTIMATE";
      packageId: string;
      measureCosts: MeasureCost[];
      unpricedMeasureIds: RenovationMeasureId[];
    }
  | { type: "DISMISS_QUOTE_REVIEW" }
  | { type: "SET_ANALYSIS_LEVEL"; level: AnalysisLevel }

  // Funding options
  | { type: "SET_FINANCING_TYPE"; financingType: FinancingType }
  | { type: "SET_LOAN"; loan: LoanDetails }
  | { type: "SET_INCENTIVES"; incentives: IncentiveDetails }
  | ({ type: "SET_ENERGY_TARIFFS" } & EnergyTariffOverrides)

  // Evaluation
  | { type: "START_EVALUATION" }
  | {
      type: "SET_EVALUATION_RESULTS";
      scenarios: RenovationScenario[];
      financial: Record<ScenarioId, FinancialResults>;
      breakEven: Record<ScenarioId, BreakEvenEstimate>;
    }
  | { type: "EVALUATION_ERROR"; error: string }

  // Results interaction
  | { type: "SELECT_PERSONA"; persona: string }

  // MCDA ranking
  | { type: "START_RANKING" }
  | { type: "SET_RANKING"; ranking: MCDARankingResult[] }
  | { type: "RANKING_ERROR"; error: string }

  // Reset
  | { type: "RESET" };
