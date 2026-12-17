import { describe, expect, test } from "vitest";
import {
  homeAssistantReducer,
  initialState,
} from "../../../src/features/home-assistant/context/homeAssistantReducer";
import type {
  HomeAssistantAction,
  HomeAssistantState,
} from "../../../src/features/home-assistant/context/types";
import {
  ANALYSIS_COST_FIELDS,
  hasAssessableCosts,
  resolvePackageCosts,
} from "../../../src/features/home-assistant/services/packageCosts";
import type {
  MeasureCost,
  RenovationMeasureId,
  RenovationPackage,
} from "../../../src/types/renovation";

const windows: RenovationPackage = {
  id: "package-windows",
  label: "Windows",
  measureIds: ["windows"],
};
const heatPump: RenovationPackage = {
  id: "package-heat-pump",
  label: "Heat pump",
  measureIds: ["air-water-heat-pump"],
};
const both: RenovationPackage = {
  id: "package-windows-heat-pump",
  label: "Windows + heat pump",
  measureIds: ["windows", "air-water-heat-pump"],
};
const packages = [windows, heatPump, both];

const WINDOWS_ESTIMATE = 4_100;
const WINDOWS_QUOTE = 3_800;
const HEAT_PUMP_ESTIMATE = 8_700;
const HEAT_PUMP_MAINTENANCE = 285;
const COMBINED_QUOTE = 11_500;
/** Windows quote plus heat pump estimate. */
const QUOTED_WINDOWS_WITH_HEAT_PUMP = 12_500;

function estimateRow(
  measureId: RenovationMeasureId,
  cost: number | null,
  annualMaintenanceCost?: number,
): MeasureCost {
  return {
    measureId,
    quantity: null,
    unitPrice: null,
    unit: null,
    cost,
    annualMaintenanceCost,
  };
}

const estimateRows: Record<string, MeasureCost> = {
  windows: estimateRow("windows", WINDOWS_ESTIMATE),
  "air-water-heat-pump": estimateRow(
    "air-water-heat-pump",
    HEAT_PUMP_ESTIMATE,
    HEAT_PUMP_MAINTENANCE,
  ),
};

function run(
  actions: HomeAssistantAction[],
  from: HomeAssistantState = initialState,
): HomeAssistantState {
  return actions.reduce(homeAssistantReducer, from);
}

function estimateFor(pkg: RenovationPackage): HomeAssistantAction {
  return {
    type: "SET_PACKAGE_COST_ESTIMATE",
    packageId: pkg.id,
    measureCosts: pkg.measureIds.map((measureId) => estimateRows[measureId]),
    unpricedMeasureIds: [],
  };
}

const allEstimated: HomeAssistantAction[] = [
  { type: "SET_SUGGESTED_PACKAGES", packages },
  ...packages.map(estimateFor),
];

const quoteWindows: HomeAssistantAction = {
  type: "SET_MEASURE_QUOTE",
  measureId: "windows",
  field: "investment",
  value: WINDOWS_QUOTE,
};

describe("HRA package costs from quotes and estimates", () => {
  // A wrong total here is sent to the risk assessment as the package's cost.
  test("a measure quote applies to every package that includes the measure", () => {
    const state = run([...allEstimated, quoteWindows]);

    expect(resolvePackageCosts(windows, state)).toEqual({
      investment: { value: WINDOWS_QUOTE, source: "user" },
      annualMaintenance: { value: 0, source: null },
    });
    expect(resolvePackageCosts(heatPump, state)).toEqual({
      investment: { value: HEAT_PUMP_ESTIMATE, source: "estimate" },
      annualMaintenance: { value: HEAT_PUMP_MAINTENANCE, source: "estimate" },
    });
    expect(resolvePackageCosts(both, state)).toEqual({
      investment: { value: QUOTED_WINDOWS_WITH_HEAT_PUMP, source: "mixed" },
      annualMaintenance: { value: HEAT_PUMP_MAINTENANCE, source: "estimate" },
    });
  });

  test("a whole-package quote overrides only that package, one amount at a time", () => {
    const state = run([
      ...allEstimated,
      quoteWindows,
      {
        type: "SET_PACKAGE_QUOTE",
        packageId: both.id,
        field: "investment",
        value: COMBINED_QUOTE,
      },
    ]);

    expect(resolvePackageCosts(both, state)).toEqual({
      investment: { value: COMBINED_QUOTE, source: "user" },
      annualMaintenance: { value: HEAT_PUMP_MAINTENANCE, source: "estimate" },
    });
    expect(resolvePackageCosts(windows, state).investment.value).toBe(
      WINDOWS_QUOTE,
    );
    expect(resolvePackageCosts(heatPump, state).investment.value).toBe(
      HEAT_PUMP_ESTIMATE,
    );
  });

  // Guards the user's figures against the automatic lookup, in either order.
  test("an estimate never replaces a quote and returns when the quote is removed", () => {
    const quotedFirst = run([
      { type: "SET_SUGGESTED_PACKAGES", packages },
      quoteWindows,
      ...packages.map(estimateFor),
    ]);
    expect(resolvePackageCosts(windows, quotedFirst).investment).toEqual({
      value: WINDOWS_QUOTE,
      source: "user",
    });

    const removed = run([{ ...quoteWindows, value: null }], quotedFirst);
    expect(resolvePackageCosts(windows, removed).investment).toEqual({
      value: WINDOWS_ESTIMATE,
      source: "estimate",
    });
  });

  // A blank total is what keeps an unpriced package out of the comparison.
  test("a package stays unpriced until every measure has an amount", () => {
    const unpriced = run([
      { type: "SET_SUGGESTED_PACKAGES", packages },
      {
        type: "SET_PACKAGE_COST_ESTIMATE",
        packageId: both.id,
        measureCosts: [
          estimateRow("windows", null),
          estimateRows["air-water-heat-pump"],
        ],
        unpricedMeasureIds: ["windows"],
      },
    ]);
    const costs = resolvePackageCosts(both, unpriced);
    expect(costs.investment).toEqual({ value: null, source: null });
    expect(hasAssessableCosts(costs)).toBe(false);

    const filled = resolvePackageCosts(both, run([quoteWindows], unpriced));
    expect(filled.investment).toEqual({
      value: QUOTED_WINDOWS_WITH_HEAT_PUMP,
      source: "mixed",
    });
    expect(hasAssessableCosts(filled)).toBe(true);
  });

  test("changing the home forgets estimates, keeps quotes and asks for a review", () => {
    const estimated = run(allEstimated);
    const edited = run(
      [{ type: "SET_BUILDING", building: { floorArea: 160 } }],
      estimated,
    );
    expect(resolvePackageCosts(heatPump, edited).investment.value).toBeNull();
    expect(edited.quotesNeedReview).toBe(false);

    const editedWithQuote = run(
      [quoteWindows, { type: "SET_BUILDING", building: { floorArea: 160 } }],
      estimated,
    );
    expect(resolvePackageCosts(windows, editedWithQuote).investment).toEqual({
      value: WINDOWS_QUOTE,
      source: "user",
    });
    expect(editedWithQuote.quotesNeedReview).toBe(true);
  });

  test("a break-even estimate needs no investment, an assessment does", () => {
    // Windows need no maintenance, so nothing has been priced or typed here.
    const costs = resolvePackageCosts(windows, initialState);

    expect(hasAssessableCosts(costs, ANALYSIS_COST_FIELDS["break-even"])).toBe(
      true,
    );
    expect(hasAssessableCosts(costs, ANALYSIS_COST_FIELDS.assessment)).toBe(
      false,
    );
  });
});
