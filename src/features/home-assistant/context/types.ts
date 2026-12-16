import type { EnergyTariffOverrides } from "../../../services/energyTariffService";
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
  BuildingInfo,
  FinancialResults,
  FinancingType,
  FundingOptions,
  IncentiveDetails,
  LoanDetails,
  MCDARankingResult,
  MeasureCost,
  PackageFinancialInputsById,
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
  PackageFinancialInput,
  PackageFinancialInputsById,
  PercentileData,
  RenovationPackage,
  RenovationMeasureId,
  RenovationScenario,
  RenovationSelections,
  ScenarioId,
} from "../../../types/renovation";

// ─────────────────────────────────────────────────────────────────────────────
// Complete State Shape
// ─────────────────────────────────────────────────────────────────────────────

export interface HomeAssistantState {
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
  packageFinancialInputs: PackageFinancialInputsById;

  // Screen 3 results
  scenarios: RenovationScenario[];
  financialResults: Record<ScenarioId, FinancialResults>; // keyed by scenario ID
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
  | {
      type: "SET_PACKAGE_FINANCIAL_INPUT";
      packageId: string;
      field: "capex" | "annualMaintenanceCost";
      value: number | null;
    }
  | {
      type: "SET_PACKAGE_COST_ESTIMATE";
      packageId: string;
      /** Null when a measure has no reference price. */
      capex: number | null;
      annualMaintenanceCost: number | null;
      measureCosts: MeasureCost[];
      unpricedMeasureIds: RenovationMeasureId[];
    }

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
