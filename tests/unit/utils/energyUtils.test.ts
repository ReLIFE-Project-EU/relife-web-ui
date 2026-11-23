import { describe, test, expect } from "vitest";

import {
  computeDailyMeanOperativeTemperatures,
  resolveEpcRatingIntensity,
  transformColumnarToRowFormat,
  calculateAnnualTotals,
} from "../../../src/services/energyUtils";

import type {
  HourlyBuildingRecord,
  HourlyBuildingColumnar,
} from "../../../src/types/forecasting";

// ─────────────────────────────────────────────────────────────────────────────
// resolveEpcRatingIntensity
// ─────────────────────────────────────────────────────────────────────────────

describe("resolveEpcRatingIntensity", () => {
  test("prefers primary energy when available", () => {
    expect(
      resolveEpcRatingIntensity(
        {
          primaryEnergy: 18000,
          deliveredTotal: 12000,
          annualEnergyNeeds: 9000,
        },
        100,
      ),
    ).toEqual({ intensity: 180, basis: "primary" });
  });

  test("falls back to delivered energy when primary is missing", () => {
    expect(
      resolveEpcRatingIntensity(
        { deliveredTotal: 12000, annualEnergyNeeds: 9000 },
        100,
      ),
    ).toEqual({ intensity: 120, basis: "delivered" });
  });

  test("falls back to thermal demand and flags it when neither is available", () => {
    expect(resolveEpcRatingIntensity({ annualEnergyNeeds: 9000 }, 100)).toEqual(
      { intensity: 90, basis: "thermal-demand" },
    );
  });

  test("guards against non-positive floor area with DEFAULT_FLOOR_AREA", () => {
    expect(
      resolveEpcRatingIntensity(
        { primaryEnergy: 9000, annualEnergyNeeds: 9000 },
        0,
      ),
    ).toEqual({ intensity: 90, basis: "primary" });
  });

  test("ignores non-finite primary energy and falls through", () => {
    expect(
      resolveEpcRatingIntensity(
        { primaryEnergy: NaN, deliveredTotal: 12000, annualEnergyNeeds: 9000 },
        100,
      ),
    ).toEqual({ intensity: 120, basis: "delivered" });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// calculateAnnualTotals
// ─────────────────────────────────────────────────────────────────────────────

describe("calculateAnnualTotals", () => {
  test("sums separate Q_H/Q_C over 8760 hourly records (Wh → kWh)", () => {
    const hourlyData: HourlyBuildingRecord[] = Array.from(
      { length: 8760 },
      (_, i) => ({
        timestamp: `h${i}`,
        Q_H: 100,
        Q_C: 50,
      }),
    );

    const result = calculateAnnualTotals(hourlyData);

    expect(result.Q_H_total).toBeCloseTo(876, 1);
    expect(result.Q_C_total).toBeCloseTo(438, 1);
    expect(result.Q_HC_total).toBeCloseTo(1314, 1);
  });

  test("splits signed Q_HC into heating (+) and cooling (−)", () => {
    // 4380 heating hours at +100 Wh, 4380 cooling hours at −50 Wh
    const hourlyData: HourlyBuildingRecord[] = [
      ...Array.from(
        { length: 4380 },
        (_, i): HourlyBuildingRecord => ({
          timestamp: `h${i}`,
          Q_HC: 100,
        }),
      ),
      ...Array.from(
        { length: 4380 },
        (_, i): HourlyBuildingRecord => ({
          timestamp: `c${i}`,
          Q_HC: -50,
        }),
      ),
    ];

    const result = calculateAnnualTotals(hourlyData);

    expect(result.Q_H_total).toBeCloseTo(438, 1);
    expect(result.Q_C_total).toBeCloseTo(219, 1);
    expect(result.Q_HC_total).toBeCloseTo(657, 1);
  });

  test("returns zeros for empty input", () => {
    const result = calculateAnnualTotals([]);

    expect(result.Q_H_total).toBe(0);
    expect(result.Q_C_total).toBe(0);
    expect(result.Q_HC_total).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// transformColumnarToRowFormat
// ─────────────────────────────────────────────────────────────────────────────

describe("transformColumnarToRowFormat", () => {
  test("transposes two-column columnar data into row records", () => {
    const columnar: HourlyBuildingColumnar = { Q_H: [1, 2], Q_C: [3, 4] };
    const rows = transformColumnarToRowFormat(columnar);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ Q_H: 1, Q_C: 3 });
    expect(rows[1]).toMatchObject({ Q_H: 2, Q_C: 4 });
  });

  test("transposes single-column columnar data", () => {
    const columnar: HourlyBuildingColumnar = { Q_HC: [5, 6, 7] };
    const rows = transformColumnarToRowFormat(columnar);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ Q_HC: 5 });
    expect(rows[1]).toMatchObject({ Q_HC: 6 });
    expect(rows[2]).toMatchObject({ Q_HC: 7 });
  });
});

describe("computeDailyMeanOperativeTemperatures", () => {
  test("uses daily means from the final assessment period and drops warm-up hours", () => {
    const temperatures = [
      ...Array(24).fill(99),
      ...Array(24).fill(18),
      ...Array(24).fill(22),
    ];

    expect(
      computeDailyMeanOperativeTemperatures({ T_op: temperatures }, 2),
    ).toEqual([18, 22]);
  });

  test("rejects profiles shorter than the requested assessment period", () => {
    expect(() =>
      computeDailyMeanOperativeTemperatures({ T_op: Array(24).fill(20) }, 2),
    ).toThrow("requires 48 hourly temperatures");
  });
});
