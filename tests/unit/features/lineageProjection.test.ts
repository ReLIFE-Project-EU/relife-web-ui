import { describe, expect, test } from "vitest";
import { projectLineage } from "../../../src/features/lineage/projectLineage";
import type { BuildingPayload } from "../../../src/types/archetype";
import type { AuditPayloads } from "../../../src/types/auditEvents";
import type { ECMApplicationParams } from "../../../src/types/forecasting";
import type { AuditEvent } from "../../../src/utils/auditLogger";

function event<E extends keyof AuditPayloads>(
  name: E,
  data: AuditPayloads[E],
  scenarioId?: string,
): AuditEvent {
  return {
    ts: "2026-10-09T00:00:00.000Z",
    level: "debug",
    category: "pipeline",
    event: name,
    scope: "hra",
    runId: "hra-run",
    scenarioId,
    data,
  };
}

const scaled = {
  hvacTotal: 25429,
  deliveredTotal: undefined,
  carrierBreakdown: undefined,
};

describe("projectLineage", () => {
  // The modified path logs the reference building and the simulated one; the
  // lineage must explain the simulated one whatever the emit order.
  test("energy profile uses the simulated building over its reference", () => {
    const summary = (basis: "archetype" | "custom", archetypeArea: number) =>
      event("energy.simulation.summary", {
        basis,
        archetypeArea,
        userArea: 100,
        areaScaleFactor: 100 / archetypeArea,
        annualTotalsRaw: { Q_HC_total: 25429, deliveredTotal: undefined },
        scaled,
        uniSummary: undefined,
      });

    const { energyProfile } = projectLineage([
      summary("custom", 120),
      summary("archetype", 165.4),
    ]);

    const areaRow = energyProfile
      .find((step) => step.title === "Scaled to your floor area")
      ?.tables[0].rows.find((row) => row.label === "Simulated floor area (m²)");
    expect(areaRow?.values).toEqual([120]);
  });

  // Going back and re-evaluating appends to the same run; stale packages must
  // not show up as columns, and a package missing its energy must not hide
  // the others.
  test("renovation columns come from the latest evaluation only", () => {
    const start = (id: string, label: string) =>
      event(
        "renovation.scenario.start",
        { packageLabel: label, measureIds: [] },
        id,
      );
    const scaling = (id: string) =>
      event(
        "renovation.ecm.scaling",
        {
          userArea: 100,
          archetypeFloorArea: 100,
          areaScaleFactor: 1,
          raw: { hvacTotal: 25429, deliveredTotal: undefined },
          scaled: { ...scaled, pvSelfConsumption: undefined },
          uniSummary: undefined,
        },
        id,
      );

    const { renovation } = projectLineage([
      event("renovation.evaluate.start", { packageIds: ["old"] }),
      start("current", "Current Status"),
      start("old", "Old package"),
      scaling("current"),
      scaling("old"),
      event("renovation.evaluate.start", { packageIds: ["windows"] }),
      start("current", "Current Status"),
      start("windows", "Windows"),
      scaling("current"),
    ]);

    const simulated = renovation.find(
      (step) => step.title === "Simulated building",
    );
    expect(simulated?.tables[0].columns).toEqual(["Current Status", "Windows"]);
  });

  // The baseline column reads the simulated building, only for parts a package changes.
  test("packages table sets today's values next to each package's", () => {
    const bui = (wallU: number) =>
      ({
        building_surface: [
          {
            name: "Wall",
            type: "opaque",
            area: 40,
            u_value: wallU,
            sky_view_factor: 0.5,
            orientation: { azimuth: 0, tilt: 90 },
          },
          {
            name: "Roof",
            type: "opaque",
            area: 50,
            u_value: 1.1,
            sky_view_factor: 1,
            orientation: { azimuth: 0, tilt: 0 },
          },
        ],
      }) as BuildingPayload;

    const { renovation } = projectLineage([
      event("energy.archetype.details", {
        catalogueBui: bui(1.5),
        modifiedBui: bui(0.9),
        uni11300Config: { heating_params: { eta_generation: 0.85 } },
        simulationLocation: { lat: 0, lng: 0, source: "catalogue" },
      }),
      event("renovation.evaluate.start", { packageIds: ["package"] }),
      event(
        "renovation.scenario.start",
        { packageLabel: "Current status", measureIds: [] },
        "current",
      ),
      event(
        "renovation.scenario.start",
        {
          packageLabel: "Package",
          measureIds: ["wall-insulation", "air-water-heat-pump"],
        },
        "package",
      ),
      event(
        "renovation.ecm.params",
        {
          ecmParams: {
            u_wall: 0.25,
            use_heat_pump: true,
            heat_pump_cop: 3.2,
          } as ECMApplicationParams,
        },
        "package",
      ),
    ]);

    // Wall and heat generation, each as [today, package]; no roof row.
    const [packages] = renovation;
    expect(packages.tables[0].rows.map((row) => row.values)).toEqual([
      [0.9, 0.25],
      [0.85, 3.2],
    ]);
  });
});
