import { describe, expect, test } from "vitest";

import { rankPackages } from "../../../../../src/features/strategy-explorer/services/rseRankingService";
import type {
  RSEPackageAggregate,
  RSERankingResult,
} from "../../../../../src/features/strategy-explorer/types";

function makeAggregate(
  packageId: RSEPackageAggregate["packageId"],
  overrides: Partial<RSEPackageAggregate> = {},
): RSEPackageAggregate {
  const { financialIndicators, ...restOverrides } = overrides;

  return {
    packageId,
    totalBuildings: 10,
    totalCapexEur: 100_000,
    totalEffectiveCapexEur: 100_000,
    totalAnnualMaintenanceEur: 1_000,
    totalAnnualEnergySavingsKwh: 10_000,
    totalAnnualCo2ReductionTon: 2,
    energySavedPerEur: 0.1,
    co2ReducedTonPerEur: 0.00002,
    ...restOverrides,
    financialIndicators: financialIndicators ?? {
      aggregateNPV: 10_000,
      aggregateROI: 0.2,
    },
  };
}

function criterionOf(ranking: RSERankingResult, key: string) {
  return ranking.criteria.find((criterion) => criterion.key === key)!;
}

function resultOf(ranking: RSERankingResult, key: string): number {
  return criterionOf(ranking, key).result;
}

describe("rankPackages", () => {
  test("ranks energy goals by energy saved per euro and absolute savings", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          energySavedPerEur: 0.2,
          totalAnnualEnergySavingsKwh: 5_000,
        }),
        makeAggregate("combined", {
          energySavedPerEur: 0.1,
          totalAnnualEnergySavingsKwh: 20_000,
        }),
      ],
      { kind: "energy" },
      { projectLifetimeYears: 20 },
    );

    // A 4x lead on absolute savings outweighs a 2x lead on savings per euro;
    // min/max rescaling flattened both to a plain win.
    expect(rankings[0].packageId).toBe("combined");
    expect(resultOf(rankings[0], "totalAnnualEnergySavingsKwh")).toBe(1);
    expect(resultOf(rankings[0], "energySavedPerEur")).toBeCloseTo(0.5);
    expect(resultOf(rankings[1], "energySavedPerEur")).toBe(1);
    expect(criterionOf(rankings[0], "energySavedPerEur").weight).toBe(0.55);
    expect(criterionOf(rankings[0], "totalAnnualEnergySavingsKwh").weight).toBe(
      0.45,
    );
    expect(rankings[0].score).toBeCloseTo(0.725);
  });

  test("ranks emission goals by CO2 reduced per euro and absolute reduction", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          co2ReducedTonPerEur: 0.00004,
          totalAnnualCo2ReductionTon: 2,
        }),
        makeAggregate("combined", {
          co2ReducedTonPerEur: 0.00002,
          totalAnnualCo2ReductionTon: 10,
        }),
      ],
      { kind: "emission" },
      { projectLifetimeYears: 20 },
    );

    expect(rankings[0].packageId).toBe("combined");
    expect(resultOf(rankings[0], "totalAnnualCo2ReductionTon")).toBe(1);
    expect(resultOf(rankings[1], "co2ReducedTonPerEur")).toBe(1);
  });

  test("ranks financial goals by budget fit and aggregate indicators", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: {
            aggregateROI: 0.1,
            aggregateNPV: 1_000,
            aggregatePayback: { kind: "years", years: 8 },
          },
        }),
        makeAggregate("combined", {
          renovatableBuildingsWithinBudget: 5,
          financialIndicators: {
            aggregateROI: 0.3,
            aggregateNPV: 5_000,
            aggregatePayback: { kind: "years", years: 4 },
          },
        }),
      ],
      { kind: "financial", maxBudgetEur: 100_000 },
      { projectLifetimeYears: 20 },
    );

    expect(rankings[0].packageId).toBe("combined");
    expect(resultOf(rankings[0], "aggregateROI")).toBe(1);
    expect(resultOf(rankings[0], "aggregateNPV")).toBe(1);
    expect(resultOf(rankings[0], "aggregatePayback")).toBe(1);
  });

  test("normalizes all-equal valid metrics to one", () => {
    const rankings = rankPackages(
      [makeAggregate("envelope"), makeAggregate("combined")],
      { kind: "energy" },
      { projectLifetimeYears: 20 },
    );

    expect(rankings[0].score).toBe(1);
    expect(rankings[1].score).toBe(1);
  });

  test("gives invalid entries zero score when all valid metrics are equal", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: {
            aggregateROI: 0.2,
            aggregateNPV: 1_000,
            aggregatePayback: { kind: "years", years: 5 },
          },
        }),
        makeAggregate("combined", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: {
            aggregateROI: undefined,
            aggregateNPV: 1_000,
            aggregatePayback: { kind: "years", years: 5 },
          },
        }),
      ],
      { kind: "financial", maxBudgetEur: 100_000 },
      { projectLifetimeYears: 20 },
    );

    // Both valid metrics (budget fit, NPV, payback) are equal → score 1 each
    // Invalid ROI should contribute 0, not 1
    const envelopeScore = rankings.find((r) => r.packageId === "envelope")!;
    const combinedScore = rankings.find((r) => r.packageId === "combined")!;

    expect(resultOf(envelopeScore, "aggregateROI")).toBe(1);
    expect(resultOf(combinedScore, "aggregateROI")).toBe(0);
  });

  test("keeps losers at zero while any package clears break-even", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: { aggregateROI: 0.2, aggregateNPV: 1_000 },
        }),
        makeAggregate("systems-heat-pump", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: { aggregateROI: -0.1, aggregateNPV: -1_000 },
        }),
        makeAggregate("combined", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: { aggregateROI: -0.9, aggregateNPV: -9_000 },
        }),
      ],
      { kind: "financial", maxBudgetEur: 100_000 },
      { projectLifetimeYears: 20 },
    );

    // Break-even stays the bottom of the scale when a winner exists, so the
    // two losers tie at zero however differently they lose.
    const byId = new Map(rankings.map((r) => [r.packageId, r]));
    expect(resultOf(byId.get("envelope")!, "aggregateROI")).toBe(1);
    expect(resultOf(byId.get("systems-heat-pump")!, "aggregateROI")).toBe(0);
    expect(resultOf(byId.get("combined")!, "aggregateROI")).toBe(0);
    expect(rankings[0].packageId).toBe("envelope");
  });

  test("ranks least-bad first when no package clears break-even", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: { aggregateROI: -0.9, aggregateNPV: -9_000 },
        }),
        makeAggregate("combined", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: { aggregateROI: -0.1, aggregateNPV: -1_000 },
        }),
      ],
      { kind: "financial", maxBudgetEur: 100_000 },
      { projectLifetimeYears: 20 },
    );

    expect(rankings.map((r) => r.packageId)).toEqual(["combined", "envelope"]);
    const byId = new Map(rankings.map((r) => [r.packageId, r]));
    expect(resultOf(byId.get("combined")!, "aggregateROI")).toBe(1);
    expect(resultOf(byId.get("combined")!, "aggregateNPV")).toBe(1);
    expect(resultOf(byId.get("envelope")!, "aggregateROI")).toBe(0);
  });

  test("all-invalid financial metric components contribute zero without NaN", () => {
    const rankings = rankPackages(
      [
        makeAggregate("envelope", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: {},
        }),
        makeAggregate("combined", {
          renovatableBuildingsWithinBudget: 1,
          financialIndicators: {},
        }),
      ],
      { kind: "financial", maxBudgetEur: 100_000 },
      { projectLifetimeYears: 20 },
    );

    for (const ranking of rankings) {
      expect(Number.isNaN(ranking.score)).toBe(false);
      expect(resultOf(ranking, "aggregateROI")).toBe(0);
      expect(resultOf(ranking, "aggregateNPV")).toBe(0);
      expect(resultOf(ranking, "aggregatePayback")).toBe(0);
    }
  });

  test("ties follow RSE package order", () => {
    const rankings = rankPackages(
      [makeAggregate("combined"), makeAggregate("envelope")],
      { kind: "energy" },
      { projectLifetimeYears: 20 },
    );

    expect(rankings.map((ranking) => ranking.packageId)).toEqual([
      "envelope",
      "combined",
    ]);
  });
});
