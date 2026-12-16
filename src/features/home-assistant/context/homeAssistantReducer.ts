/**
 * Reducer for the Home Renovation Assistant wizard state.
 */

import { PACKAGE_SELECTION_MAX, PROJECT_LIFETIME_DEFAULT } from "../constants";
import { DEFAULT_FUNDING_OPTIONS } from "../../../constants/funding";
import { hasMaintainedMeasure } from "../../../services/renovationActions";
import type { RenovationPackage } from "../../../types/renovation";
import type {
  BuildingInfo,
  FundingOptions,
  HomeAssistantAction,
  HomeAssistantState,
  PackageFinancialInputsById,
  RenovationSelections,
} from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// Temporary defaults — pre-fill cost fields while the Financial API requires
// non-null values. These will be removed once the backend accepts null.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Initial State
// ─────────────────────────────────────────────────────────────────────────────

const initialBuilding: BuildingInfo = {
  // Location and basic identification
  country: "", // Will be populated from available archetypes
  lat: null,
  lng: null,

  // Building category (from archetype)
  buildingType: "", // Will be populated from archetype category

  // Construction period (from archetype)
  constructionPeriod: "", // Will be populated from archetype name

  // Archetype selection
  selectedArchetype: undefined,
  tentativeArchetype: undefined,
  isModified: false,

  // User-modifiable fields
  floorArea: null,
  numberOfFloors: null,
  apartmentLocation: undefined,

  // Deprecated fields (kept for compatibility)

  // Financial API fields
  constructionYear: null,
  floorNumber: null,
  projectLifetime: PROJECT_LIFETIME_DEFAULT,
};

const initialRenovation: RenovationSelections = {
  selectedMeasures: [],
  // HRA prices each package individually (packageFinancialInputs); these
  // shared fields are only consumed by PRA, so HRA leaves them unset.
  estimatedCapex: null,
  estimatedMaintenanceCost: null,
};

const initialFunding: FundingOptions = DEFAULT_FUNDING_OPTIONS;

export const initialState: HomeAssistantState = {
  currentStep: 0,
  building: initialBuilding,
  estimation: null,
  renovation: initialRenovation,
  funding: initialFunding,
  gasTariffOverrideEurPerKwh: null,
  electricityTariffOverrideEurPerKwh: null,
  suggestedPackages: [],
  selectedPackageIds: [],
  packageFinancialInputs: {},
  scenarios: [],
  financialResults: {} as Record<string, never>,
  selectedPersona: "cost-optimization",
  mcdaRanking: null,
  isEstimating: false,
  isEvaluating: false,
  isRanking: false,
  error: null,
};

/**
 * Helper to clear all evaluation results when renovation inputs change.
 * Ensures cache coherency by invalidating dependent data.
 */
const clearedEvaluationResults = {
  scenarios: [] as HomeAssistantState["scenarios"],
  financialResults: {} as Record<string, never>,
  mcdaRanking: null,
} as const;

/**
 * Helper to clear financial results when funding options change.
 * Scenarios remain valid since building/renovation inputs haven't changed.
 */
const clearedFinancialResults = {
  financialResults: {} as Record<string, never>,
  mcdaRanking: null,
} as const;

/** Maintenance cost before any estimate: zero when no measure needs maintenance. */
function unestimatedMaintenanceCost(
  packages: RenovationPackage[],
  packageId: string,
): number | null {
  const pkg = packages.find((candidate) => candidate.id === packageId);
  return pkg && !hasMaintainedMeasure(pkg.measureIds) ? 0 : null;
}

function createDefaultPackageFinancialInput(
  packages: RenovationPackage[],
  packageId: string,
) {
  // Costs start empty so the renovation step can auto-estimate them from the EU
  // reference-data lookup; the user can override the pre-filled values.
  return {
    capex: null,
    annualMaintenanceCost: unestimatedMaintenanceCost(packages, packageId),
    capexAutoEstimated: false,
    opexAutoEstimated: false,
  };
}

function syncPackageFinancialInputs(
  packages: RenovationPackage[],
  currentInputs: PackageFinancialInputsById,
): PackageFinancialInputsById {
  return packages.reduce<PackageFinancialInputsById>((acc, { id }) => {
    acc[id] =
      currentInputs[id] ?? createDefaultPackageFinancialInput(packages, id);
    return acc;
  }, {});
}

/** Empties the costs estimated for the previous building; typed costs stay. */
function forgetEstimatedCosts(
  inputs: PackageFinancialInputsById,
  packages: RenovationPackage[],
): PackageFinancialInputsById {
  return Object.fromEntries(
    Object.entries(inputs).map(([packageId, input]) => [
      packageId,
      {
        capex: input.capexAutoEstimated ? null : input.capex,
        annualMaintenanceCost: input.opexAutoEstimated
          ? unestimatedMaintenanceCost(packages, packageId)
          : input.annualMaintenanceCost,
        capexAutoEstimated: false,
        opexAutoEstimated: false,
      },
    ]),
  );
}

/** Drops everything derived from the previous building. */
function clearedForBuildingChange(state: HomeAssistantState) {
  return {
    estimation: null,
    packageFinancialInputs: forgetEstimatedCosts(
      state.packageFinancialInputs,
      state.suggestedPackages,
    ),
    ...clearedEvaluationResults,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Reducer
// ─────────────────────────────────────────────────────────────────────────────

export function homeAssistantReducer(
  state: HomeAssistantState,
  action: HomeAssistantAction,
): HomeAssistantState {
  switch (action.type) {
    // ─────────────────────────────────────────────────────────────────────────
    // Navigation
    // ─────────────────────────────────────────────────────────────────────────
    case "SET_STEP":
      return { ...state, currentStep: action.step, error: null };

    case "NEXT_STEP":
      if (state.currentStep < 2) {
        return {
          ...state,
          currentStep: (state.currentStep + 1) as 0 | 1 | 2,
          error: null,
        };
      }
      return state;

    case "PREV_STEP":
      if (state.currentStep > 0) {
        return {
          ...state,
          currentStep: (state.currentStep - 1) as 0 | 1 | 2,
          error: null,
        };
      }
      return state;

    // ─────────────────────────────────────────────────────────────────────────
    // Building Info Updates
    // ─────────────────────────────────────────────────────────────────────────
    case "SET_BUILDING":
      return {
        ...state,
        building: {
          ...state.building,
          ...action.building,
        },
        ...clearedForBuildingChange(state),
      };

    case "RESET_BUILDING":
      return {
        ...state,
        building: initialBuilding,
        ...clearedForBuildingChange(state),
      };

    // ─────────────────────────────────────────────────────────────────────────
    // Estimation
    // ─────────────────────────────────────────────────────────────────────────
    case "START_ESTIMATION":
      return {
        ...state,
        isEstimating: true,
        error: null,
      };

    case "SET_ESTIMATION":
      return {
        ...state,
        estimation: action.result,
        isEstimating: false,
        error: null,
      };

    case "ESTIMATION_ERROR":
      return {
        ...state,
        isEstimating: false,
        error: action.error,
      };

    // ─────────────────────────────────────────────────────────────────────────
    // Renovation Measure Selections
    // ─────────────────────────────────────────────────────────────────────────
    case "TOGGLE_MEASURE": {
      const { measureId } = action;
      const isSelected = state.renovation.selectedMeasures.includes(measureId);
      const newSelectedMeasures = isSelected
        ? state.renovation.selectedMeasures.filter((id) => id !== measureId)
        : [...state.renovation.selectedMeasures, measureId];

      return {
        ...state,
        renovation: {
          ...state.renovation,
          selectedMeasures: newSelectedMeasures,
        },
        suggestedPackages: [],
        selectedPackageIds: [],
        packageFinancialInputs: {},
        // Clear evaluation results when selections change
        ...clearedEvaluationResults,
      };
    }

    case "SET_SUGGESTED_PACKAGES": {
      return {
        ...state,
        suggestedPackages: action.packages,
        selectedPackageIds: [],
        packageFinancialInputs: syncPackageFinancialInputs(
          action.packages,
          state.packageFinancialInputs,
        ),
        ...clearedEvaluationResults,
      };
    }

    case "TOGGLE_PACKAGE": {
      const isSelected = state.selectedPackageIds.includes(action.packageId);
      if (
        !isSelected &&
        state.selectedPackageIds.length >= PACKAGE_SELECTION_MAX
      ) {
        return state;
      }

      return {
        ...state,
        selectedPackageIds: isSelected
          ? state.selectedPackageIds.filter((id) => id !== action.packageId)
          : [...state.selectedPackageIds, action.packageId],
        ...clearedEvaluationResults,
      };
    }

    case "SET_PACKAGE_FINANCIAL_INPUT": {
      // A manual edit clears only the edited field's estimated provenance, so
      // the other field (e.g. an estimated heating CAPEX) keeps its flag.
      const estimatedFlag =
        action.field === "capex" ? "capexAutoEstimated" : "opexAutoEstimated";
      return {
        ...state,
        packageFinancialInputs: {
          ...state.packageFinancialInputs,
          [action.packageId]: {
            ...(state.packageFinancialInputs[action.packageId] ??
              createDefaultPackageFinancialInput(
                state.suggestedPackages,
                action.packageId,
              )),
            [action.field]: action.value,
            [estimatedFlag]: false,
          },
        },
        ...clearedEvaluationResults,
      };
    }

    case "SET_PACKAGE_COST_ESTIMATE": {
      return {
        ...state,
        packageFinancialInputs: {
          ...state.packageFinancialInputs,
          [action.packageId]: {
            capex: action.capex,
            annualMaintenanceCost: action.annualMaintenanceCost,
            capexAutoEstimated: action.capex !== null,
            opexAutoEstimated: action.annualMaintenanceCost !== null,
            measureCosts: action.measureCosts,
            unpricedMeasureIds: action.unpricedMeasureIds,
          },
        },
        ...clearedEvaluationResults,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Funding Options
    // ─────────────────────────────────────────────────────────────────────────
    case "SET_FINANCING_TYPE": {
      return {
        ...state,
        funding: {
          ...state.funding,
          financingType: action.financingType,
        },
        ...clearedFinancialResults,
      };
    }

    case "SET_LOAN": {
      return {
        ...state,
        funding: { ...state.funding, loan: action.loan },
        ...clearedFinancialResults,
      };
    }

    case "SET_INCENTIVES": {
      return {
        ...state,
        funding: { ...state.funding, incentives: action.incentives },
        ...clearedFinancialResults,
      };
    }

    case "SET_ENERGY_TARIFFS": {
      return {
        ...state,
        gasTariffOverrideEurPerKwh: action.gasTariffEurPerKwh,
        electricityTariffOverrideEurPerKwh: action.electricityTariffEurPerKwh,
        ...clearedFinancialResults,
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Evaluation
    // ─────────────────────────────────────────────────────────────────────────
    case "START_EVALUATION":
      return {
        ...state,
        isEvaluating: true,
        error: null,
      };

    case "SET_EVALUATION_RESULTS":
      return {
        ...state,
        scenarios: action.scenarios,
        financialResults: action.financial,
        isEvaluating: false,
        error: null,
      };

    case "EVALUATION_ERROR":
      return {
        ...state,
        isEvaluating: false,
        error: action.error,
      };

    // ─────────────────────────────────────────────────────────────────────────
    // Results Interaction
    // ─────────────────────────────────────────────────────────────────────────
    case "SELECT_PERSONA":
      return {
        ...state,
        selectedPersona: action.persona,
      };

    // ─────────────────────────────────────────────────────────────────────────
    // MCDA Ranking
    // ─────────────────────────────────────────────────────────────────────────
    case "START_RANKING":
      return {
        ...state,
        isRanking: true,
        error: null,
      };

    case "SET_RANKING":
      return {
        ...state,
        mcdaRanking: action.ranking,
        isRanking: false,
        error: null,
      };

    case "RANKING_ERROR":
      return {
        ...state,
        isRanking: false,
        error: action.error,
      };

    // ─────────────────────────────────────────────────────────────────────────
    // Reset and Error Handling
    // ─────────────────────────────────────────────────────────────────────────
    case "RESET":
      return initialState;

    default:
      return state;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper to get initial interventions for a package (used when selecting)
// ─────────────────────────────────────────────────────────────────────────────

// Function removed as it was unused and caused lint errors
