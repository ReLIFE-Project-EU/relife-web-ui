import { beforeEach, describe, expect, test, vi } from "vitest";

import { PortfolioAnalysisService } from "../../../../src/features/portfolio-advisor/services/PortfolioAnalysisService";
import {
  initialState,
  portfolioAdvisorReducer,
} from "../../../../src/features/portfolio-advisor/context/portfolioAdvisorReducer";
import type {
  PortfolioAdvisorState,
  PRABuilding,
} from "../../../../src/features/portfolio-advisor/context/types";
import type {
  IEnergyService,
  IFinancialService,
  IRenovationService,
} from "../../../../src/services/types";
import { ArchetypeMatchStrategy } from "../../../../src/services/archetypeMatching";
import type { BuildingPayload } from "../../../../src/types/archetype";
import type {
  EstimationResult,
  FinancialResults,
  FundingOptions,
  RenovationMeasureId,
  RenovationScenario,
} from "../../../../src/types/renovation";
import type { ScenarioEnergy } from "../../../../src/services/scenarioEnergy";

const estimation: EstimationResult = {
  baseline: {
    thermalNeed: 15000,
    heatingNeed: 10000,
    coolingNeed: 5000,
  } as ScenarioEnergy,
  // One wall surface, so the cost lookup has at least one priceable action.
  simulated: {
    archetype: {
      category: "Multi family House",
      country: "Greece",
      name: "MFH-1961-1980",
    },
    bui: wallOnlyBui(100),
    modeledFloorArea: 100,
  },
  simulationLocation: { lat: 0, lng: 0, source: "catalogue" },
  matchStrategy: ArchetypeMatchStrategy.USER_SELECTED,
};

function wallOnlyBui(netFloorArea: number): BuildingPayload {
  return {
    building: { net_floor_area: netFloorArea, exposed_perimeter: 100 },
    building_surface: [
      {
        name: "wall_s",
        type: "opaque",
        area: 80,
        sky_view_factor: 0.5,
        orientation: { azimuth: 0, tilt: 90 },
        u_value: 1.2,
      },
    ],
  } as unknown as BuildingPayload;
}

const scenarios: RenovationScenario[] = [
  {
    id: "current",
    packageId: null,
    label: "Current Status",
    annualEnergyNeeds: 15000,
    heatingCoolingNeeds: 15000,
    deliveredTotal: 11000,
    primaryEnergy: 16500,
    measureIds: [],
    measures: [],
  },
  {
    id: "renovated",
    packageId: "renovated",
    label: "After Renovation",
    annualEnergyNeeds: 12000,
    heatingCoolingNeeds: 12000,
    deliveredTotal: 9000,
    primaryEnergy: 14000,
    measureIds: ["wall-insulation"],
    measures: ["Wall Insulation"],
  },
];

const financialResults: Record<string, FinancialResults> = {
  renovated: {
    arv: null,
    appraisal: { kind: "skipped", reason: "non-positive-savings" },
    capitalExpenditure: 10000,
    afterRenovationValue: 200000,
  },
};

const funding: FundingOptions = {
  financingType: "self-funded",
  loan: { percentage: 0, duration: 0 },
  incentives: {
    mode: "percentage",
    upfrontPercentage: 0,
    upfrontAmount: 0,
  },
};

const stateWithResults: PortfolioAdvisorState = {
  ...initialState,
  buildingResults: {
    "building-1": {
      buildingId: "building-1",
      status: "success",
      financialResults: {
        arv: null,
        appraisal: { kind: "skipped", reason: "non-positive-savings" },
        capitalExpenditure: 10_000,
        annualMaintenanceCost: 300,
        afterRenovationValue: null,
      },
    },
  },
  analysisProgress: { completed: 1, total: 1 },
};

function createBuilding(overrides?: Partial<PRABuilding>): PRABuilding {
  return {
    id: "building-1",
    name: "Building 1",
    source: "manual",
    category: "Multi family House",
    country: "Greece",
    lat: 37.98,
    lng: 23.73,
    floorArea: 100,
    constructionPeriod: "1961-1980",
    numberOfFloors: 2,
    propertyType: "Multi family House",
    validationStatus: "valid",
    ...overrides,
  };
}

const financialAssumptions = { electricityTariffEurPerKwh: 0.3 };

describe("PortfolioAnalysisService", () => {
  const mockEstimateEPC = vi.fn();
  const mockIsAnalysisEligibleMeasure = vi.fn();
  const mockEvaluateScenarios = vi.fn();
  const mockCalculateForAllScenarios = vi.fn();
  const mockEstimatePackageCosts = vi.fn();

  let service: PortfolioAnalysisService;

  beforeEach(() => {
    vi.clearAllMocks();

    mockEstimateEPC.mockResolvedValue(estimation);
    mockEstimatePackageCosts.mockResolvedValue({
      capex: 8000,
      annualMaintenanceCost: 150,
      capexFromLookup: true,
      opexFromLookup: true,
    });
    mockIsAnalysisEligibleMeasure.mockImplementation(
      (measureId: RenovationMeasureId) =>
        [
          "wall-insulation",
          "roof-insulation",
          "windows",
          "floor-insulation",
          "condensing-boiler",
          "air-water-heat-pump",
          "pv",
        ].includes(measureId),
    );
    mockEvaluateScenarios.mockResolvedValue(scenarios);
    mockCalculateForAllScenarios.mockResolvedValue(financialResults);

    service = new PortfolioAnalysisService(
      {
        estimateEPC: mockEstimateEPC,
      } as unknown as IEnergyService,
      {
        isAnalysisEligibleMeasure: mockIsAnalysisEligibleMeasure,
        evaluateScenarios: mockEvaluateScenarios,
      } as unknown as IRenovationService,
      {
        calculateForAllScenarios: mockCalculateForAllScenarios,
        estimatePackageCosts: mockEstimatePackageCosts,
      } as unknown as IFinancialService,
    );
  });

  test.each([
    "Single Family House",
    "Multi family House",
    "Apartment buildings",
  ])("%s receives CSV geometry only for houses", async (category) => {
    for (const source of ["csv", "manual"] as const) {
      for (const existing of [undefined, { wallUValue: 0.3, floorArea: 90 }]) {
        await service.analyzePortfolio({
          financialAssumptions,
          buildings: [
            createBuilding({
              source,
              category,
              propertyType: category,
              floorArea: 150,
              numberOfFloors: 3,
              modifications: existing,
            }),
          ],
          selectedMeasures: ["wall-insulation"],
          funding,
          projectLifetime: 20,
          onProgress: vi.fn(),
          globalCapex: 12000,
          globalMaintenanceCost: 500,
        });
        const modifications =
          source === "csv" && category !== "Apartment buildings"
            ? { ...existing, floorArea: 150, numberOfFloors: 3 }
            : existing;
        expect(mockEstimateEPC).toHaveBeenLastCalledWith(
          expect.objectContaining({
            floorArea: 150,
            numberOfFloors: 3,
            modifications,
            isModified: !!modifications,
          }),
          expect.anything(),
        );
      }
    }
  });

  /**
   * Every selection shape collapses to one "renovated" package; only the
   * surviving measure ids differ, so they are asserted from one table.
   */
  test.each([
    ["system-only", ["condensing-boiler"], ["condensing-boiler"]],
    [
      "mixed envelope and system",
      ["wall-insulation", "air-water-heat-pump"],
      ["wall-insulation", "air-water-heat-pump"],
    ],
    ["PV", ["pv"], ["pv"]],
  ])(
    "%s selections produce the PRA renovated scenario and reach finance",
    async (_label, selectedMeasures, expectedMeasureIds) => {
      const results = await service.analyzePortfolio({
        financialAssumptions,
        buildings: [createBuilding()],
        selectedMeasures: selectedMeasures as RenovationMeasureId[],
        funding,
        projectLifetime: 20,
        onProgress: vi.fn(),
        globalCapex: 12000,
        globalMaintenanceCost: 500,
      });

      expect(mockEvaluateScenarios).toHaveBeenCalledWith(
        expect.any(Object),
        estimation,
        [
          {
            id: "renovated",
            label: "After Renovation",
            measureIds: expectedMeasureIds,
          },
        ],
        expect.anything(),
      );
      expect(mockCalculateForAllScenarios).toHaveBeenCalled();
      expect(results["building-1"]).toMatchObject({
        status: "success",
        financialResults: financialResults.renovated,
      });
    },
  );

  test("passes financial assumptions through to the financial service", async () => {
    await service.analyzePortfolio({
      buildings: [createBuilding()],
      selectedMeasures: ["wall-insulation"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 500,
      financialAssumptions: {
        gasTariffEurPerKwh: 0.12,
        electricityTariffEurPerKwh: 0.3,
      },
    });

    expect(mockCalculateForAllScenarios).toHaveBeenCalledWith(
      expect.objectContaining({
        financialAssumptions: {
          gasTariffEurPerKwh: 0.12,
          electricityTariffEurPerKwh: 0.3,
        },
      }),
    );
  });

  test("multiple system selections normalize to heat pump before scenario evaluation", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [createBuilding()],
      selectedMeasures: ["condensing-boiler", "air-water-heat-pump"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 500,
    });

    expect(mockEvaluateScenarios).toHaveBeenCalledWith(
      expect.any(Object),
      estimation,
      [
        {
          id: "renovated",
          label: "After Renovation",
          measureIds: ["air-water-heat-pump"],
        },
      ],
      expect.anything(),
    );
    expect(mockCalculateForAllScenarios).toHaveBeenCalled();
    expect(results["building-1"]).toMatchObject({
      status: "success",
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "Dropping 'condensing-boiler' because it is mutually exclusive with 'air-water-heat-pump'",
    );

    warnSpy.mockRestore();
  });

  test("resolves CAPEX from the Financial lookup when no override is set", async () => {
    for (const category of [
      "Single Family House",
      "Multi family House",
      "Apartment buildings",
    ]) {
      const flat = category === "Apartment buildings";
      const floorArea = flat ? 80 : 1000;
      const share = floorArea / 1000;
      const ref = { ...estimation.simulated.archetype, category };
      mockEstimateEPC.mockResolvedValue({
        ...estimation,
        simulated: {
          archetype: ref,
          bui: wallOnlyBui(1000),
          modeledFloorArea: floorArea,
        },
      });
      const results = await service.analyzePortfolio({
        financialAssumptions,
        buildings: [
          createBuilding({
            category,
            propertyType: category,
            floorArea,
            floorNumber: 1,
          }),
        ],
        selectedMeasures: ["wall-insulation"],
        funding,
        projectLifetime: 20,
        onProgress: vi.fn(),
        // No globalCapex / globalMaintenanceCost → lookup path.
      });

      expect(mockEstimateEPC).toHaveBeenLastCalledWith(
        expect.objectContaining({ floorArea, floorNumber: flat ? 1 : null }),
        expect.anything(),
      );
      expect(mockEstimatePackageCosts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          country: "Greece",
          projectLifetime: 20,
          renovationActions: [
            { action: "Wall insulation", area_m2: 80 * share },
          ],
        }),
      );
      // Looked-up costs feed the financial calculation.
      expect(mockCalculateForAllScenarios).toHaveBeenLastCalledWith(
        expect.objectContaining({
          packageFinancialInputs: {
            renovated: { capex: 8000, annualMaintenanceCost: 0 },
          },
        }),
      );
      expect(results["building-1"]).toMatchObject({
        status: "success",
        costSource: { capexFromLookup: true, opexFromLookup: false },
      });
    }
  });

  test("per-building and global values take precedence over the lookup", async () => {
    const results = await service.analyzePortfolio({
      financialAssumptions,
      // Per-building CAPEX overrides; OPEX falls back to the global override.
      buildings: [createBuilding({ estimatedCapex: 25000 })],
      selectedMeasures: ["wall-insulation", "pv"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalMaintenanceCost: 400,
    });

    // Both fields resolved without touching the lookup.
    expect(mockEstimatePackageCosts).not.toHaveBeenCalled();
    expect(mockCalculateForAllScenarios).toHaveBeenCalledWith(
      expect.objectContaining({
        packageFinancialInputs: {
          renovated: { capex: 25000, annualMaintenanceCost: 400 },
        },
      }),
    );
    expect(results["building-1"]).toMatchObject({
      status: "success",
      costSource: { capexFromLookup: false, opexFromLookup: false },
    });
  });

  // A stored value would change the result with no field on screen showing it.
  test("a package with no maintained measure ignores CSV and typed maintenance costs", async () => {
    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [createBuilding({ annualMaintenanceCost: 300 })],
      selectedMeasures: ["wall-insulation", "windows"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 400,
    });

    expect(mockCalculateForAllScenarios).toHaveBeenCalledWith(
      expect.objectContaining({
        packageFinancialInputs: {
          renovated: { capex: 12000, annualMaintenanceCost: 0 },
        },
      }),
    );
    expect(results["building-1"]).toMatchObject({
      status: "success",
      costSource: { capexFromLookup: false, opexFromLookup: false },
    });
  });

  test("a failed lookup errors only that building; others still succeed", async () => {
    mockEstimatePackageCosts.mockRejectedValueOnce(
      new Error(
        "Reference-data lookup did not return a cost for this package.",
      ),
    );

    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [
        createBuilding({ id: "needs-lookup", name: "Needs lookup" }),
        createBuilding({
          id: "has-override",
          name: "Has override",
          estimatedCapex: 12000,
          annualMaintenanceCost: 300,
        }),
      ],
      selectedMeasures: ["wall-insulation"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
    });

    expect(results["needs-lookup"].status).toBe("error");
    expect(results["needs-lookup"].error).toContain("Reference-data lookup");
    expect(results["has-override"]).toMatchObject({ status: "success" });
  });

  test("preserves the package appraisal in portfolio results", async () => {
    const professionalResults: FinancialResults = {
      ...financialResults.renovated,
      appraisal: {
        kind: "appraised",
        pointForecasts: {
          NPV: 5000,
          IRR: 0.05,
          ROI: 0.2,
          PBP: 8,
          DPP: 10,
          MonthlyAvgSavings: 40,
          SuccessRate: 0.8,
        },
        metadata: {
          project_lifetime: 20,
          capex: 10000,
          output_level: "professional",
          chart_metadata: {
            NPV: {
              bins: {
                centers: [-1000, 0, 1000],
                counts: [2, 5, 3],
                edges: [-1500, -500, 500, 1500],
              },
              statistics: {
                mean: 100,
                std: 250,
                P10: -500,
                P50: 100,
                P90: 750,
              },
            },
          },
        },
        probabilities: {
          "Pr(NPV > 0)": 0.8,
        },
      },
    };
    mockCalculateForAllScenarios.mockResolvedValue({
      renovated: professionalResults,
    });

    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [createBuilding()],
      selectedMeasures: ["wall-insulation"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 500,
    });

    expect(results["building-1"].financialResults).toEqual(professionalResults);
  });

  test("unsupported-only selections fail before scenario evaluation", async () => {
    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [createBuilding()],
      selectedMeasures: ["solar-thermal"],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 500,
    });

    expect(mockEvaluateScenarios).not.toHaveBeenCalled();
    expect(mockCalculateForAllScenarios).not.toHaveBeenCalled();
    expect(results["building-1"]).toMatchObject({
      status: "error",
    });
    expect(results["building-1"].error).toContain("analyzable measure");
  });

  test("empty selections fail before scenario evaluation", async () => {
    const results = await service.analyzePortfolio({
      financialAssumptions,
      buildings: [createBuilding()],
      selectedMeasures: [],
      funding,
      projectLifetime: 20,
      onProgress: vi.fn(),
      globalCapex: 12000,
      globalMaintenanceCost: 500,
    });

    expect(mockEvaluateScenarios).not.toHaveBeenCalled();
    expect(mockCalculateForAllScenarios).not.toHaveBeenCalled();
    expect(results["building-1"]).toMatchObject({
      status: "error",
    });
    expect(results["building-1"].error).toContain(
      "selected renovation measure",
    );
  });
});

describe("portfolioAdvisorReducer", () => {
  test("initial state follows the reference gas price", () => {
    expect(initialState.gasTariffOverrideEurPerKwh).toBeNull();
  });

  test("SET_ENERGY_TARIFFS updates tariff and clears stale analysis results", () => {
    const state = portfolioAdvisorReducer(stateWithResults, {
      type: "SET_ENERGY_TARIFFS",
      gasTariffEurPerKwh: 0.12,
      electricityTariffEurPerKwh: 0.3,
    });

    expect(state.gasTariffOverrideEurPerKwh).toBe(0.12);
    expect(state.electricityTariffOverrideEurPerKwh).toBe(0.3);
    expect(state.buildingResults).toEqual({});
    expect(state.analysisProgress).toBeNull();
  });
});
