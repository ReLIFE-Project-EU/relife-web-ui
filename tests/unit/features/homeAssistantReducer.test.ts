import { describe, expect, test } from "vitest";
import { PACKAGE_SELECTION_MAX } from "../../../src/features/home-assistant/constants";
import {
  homeAssistantReducer,
  initialState,
} from "../../../src/features/home-assistant/context/homeAssistantReducer";
import type { RenovationPackage } from "../../../src/types/renovation";

const packages: RenovationPackage[] = [
  {
    id: "package-wall-insulation",
    label: "Wall Insulation",
    measureIds: ["wall-insulation"],
  },
  {
    id: "package-roof-insulation",
    label: "Roof Insulation",
    measureIds: ["roof-insulation"],
  },
  {
    id: "package-windows",
    label: "Window Replacement",
    measureIds: ["windows"],
  },
  {
    id: "package-floor-insulation",
    label: "Floor Insulation",
    measureIds: ["floor-insulation"],
  },
];

describe("homeAssistantReducer packages and results", () => {
  test("package selection cannot exceed the configured maximum", () => {
    let state = homeAssistantReducer(initialState, {
      type: "SET_SUGGESTED_PACKAGES",
      packages,
    });

    for (const pkg of packages) {
      state = homeAssistantReducer(state, {
        type: "TOGGLE_PACKAGE",
        packageId: pkg.id,
      });
    }

    expect(state.selectedPackageIds).toHaveLength(PACKAGE_SELECTION_MAX);
    expect(state.selectedPackageIds).not.toContain("package-floor-insulation");
  });

  test("changing measures clears selection and results", () => {
    let state = homeAssistantReducer(initialState, {
      type: "SET_SUGGESTED_PACKAGES",
      packages: packages.slice(0, 2),
    });
    state = homeAssistantReducer(state, {
      type: "TOGGLE_PACKAGE",
      packageId: "package-wall-insulation",
    });
    state = {
      ...state,
      scenarios: [
        {
          id: "package-wall-insulation",
          packageId: "package-wall-insulation",
          label: "Wall Insulation",
          annualEnergyNeeds: 12000,
          heatingCoolingNeeds: 12000,
          measureIds: ["wall-insulation"],
          measures: ["Wall Insulation"],
        },
      ],
      financialResults: {
        "package-wall-insulation": {
          arv: null,
          appraisal: { kind: "skipped", reason: "non-positive-savings" },
          capitalExpenditure: 10_000,
          afterRenovationValue: 0,
        },
      },
    };

    state = homeAssistantReducer(state, {
      type: "TOGGLE_MEASURE",
      measureId: "windows",
    });

    expect(state.selectedPackageIds).toEqual([]);
    expect(state.scenarios).toEqual([]);
    expect(state.financialResults).toEqual({});
  });

  test("typing a cost invalidates prior financial results", () => {
    let state = homeAssistantReducer(initialState, {
      type: "SET_SUGGESTED_PACKAGES",
      packages: packages.slice(0, 1),
    });

    state = {
      ...state,
      financialResults: {
        "package-wall-insulation": {
          arv: null,
          appraisal: { kind: "skipped", reason: "non-positive-savings" },
          capitalExpenditure: 10_000,
          afterRenovationValue: 0,
        },
      },
      mcdaRanking: [
        { scenarioId: "package-wall-insulation", rank: 1, score: 1 },
      ],
    };

    state = homeAssistantReducer(state, {
      type: "SET_MEASURE_QUOTE",
      measureId: "wall-insulation",
      field: "investment",
      value: 9_000,
    });

    expect(state.financialResults).toEqual({});
    expect(state.mcdaRanking).toBeNull();
  });

  test("updating upfront incentive invalidates prior financial results", () => {
    const state = homeAssistantReducer(
      {
        ...initialState,
        financialResults: {
          "package-wall-insulation": {
            arv: null,
            appraisal: { kind: "skipped", reason: "non-positive-savings" },
            capitalExpenditure: 10_000,
            afterRenovationValue: 0,
          },
        },
        mcdaRanking: [
          { scenarioId: "package-wall-insulation", rank: 1, score: 1 },
        ],
      },
      {
        type: "SET_INCENTIVES",
        incentives: {
          mode: "percentage",
          upfrontPercentage: 15,
          upfrontAmount: 4_000,
        },
      },
    );

    expect(state.funding.incentives.upfrontPercentage).toBe(15);
    // Both values are retained so switching mode does not discard the other
    // entry; only `mode` decides which one is applied.
    expect(state.funding.incentives.upfrontAmount).toBe(4_000);
    expect(state.financialResults).toEqual({});
    expect(state.mcdaRanking).toBeNull();
  });

  test("updating gas tariff invalidates prior financial results", () => {
    const state = homeAssistantReducer(
      {
        ...initialState,
        financialResults: {
          "package-wall-insulation": {
            arv: null,
            appraisal: { kind: "skipped", reason: "non-positive-savings" },
            capitalExpenditure: 10_000,
            afterRenovationValue: 0,
          },
        },
        mcdaRanking: [
          { scenarioId: "package-wall-insulation", rank: 1, score: 1 },
        ],
      },
      {
        type: "SET_ENERGY_TARIFFS",
        gasTariffEurPerKwh: 0.12,
        electricityTariffEurPerKwh: 0.3,
      },
    );

    expect(state.gasTariffOverrideEurPerKwh).toBe(0.12);
    expect(state.electricityTariffOverrideEurPerKwh).toBe(0.3);
    expect(state.financialResults).toEqual({});
    expect(state.mcdaRanking).toBeNull();
  });
});
