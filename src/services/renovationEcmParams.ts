import type {
  ECMApplicationParams,
  ECMArchetypeParams,
  ECMCustomBuildingParams,
} from "../types/forecasting";
import type { BuildingPayload } from "../types/archetype";
import type { RenovationMeasureId } from "../types/renovation";
import {
  classifyEnvelopeSurface,
  type EnvelopeElement,
} from "../utils/archetypeModifier.ts";
import { PV_DEFAULTS } from "./pvConfig.ts";
import { simulatedPvKwp, type SimulatedBuilding } from "./simulatedBuilding.ts";

/**
 * Element U-values (W/m²K) the ECM engine is asked to reach. Exported because
 * the embodied-carbon calculation derives insulation thickness and glazing from
 * the same targets, keeping material carbon consistent with simulated energy.
 */
export const U_VALUE_TARGETS: Partial<Record<RenovationMeasureId, number>> = {
  "wall-insulation": 0.25,
  "roof-insulation": 0.2,
  "floor-insulation": 0.25,
  windows: 1.4,
};

export const MEASURE_TO_ELEMENT: Partial<Record<RenovationMeasureId, string>> =
  {
    "wall-insulation": "wall",
    "roof-insulation": "roof",
    "floor-insulation": "slab",
    windows: "window",
  };

/** Envelope part each insulation or window measure is applied to. */
export const ENVELOPE_ELEMENT_BY_MEASURE: Partial<
  Record<RenovationMeasureId, EnvelopeElement>
> = {
  "wall-insulation": "wall",
  "roof-insulation": "roof",
  "floor-insulation": "floor",
  windows: "window",
};

/** Envelope measures whose part already has a U-value at or below the target. */
export function measuresAlreadyMet(
  bui: BuildingPayload,
): RenovationMeasureId[] {
  return (
    Object.keys(ENVELOPE_ELEMENT_BY_MEASURE) as RenovationMeasureId[]
  ).filter((measureId) => {
    // Per surface: an area-weighted mean of equal values can round above the target.
    const surfaces = bui.building_surface.filter(
      (surface) =>
        classifyEnvelopeSurface(surface) ===
        ENVELOPE_ELEMENT_BY_MEASURE[measureId],
    );
    return (
      surfaces.length > 0 &&
      surfaces.every(
        (surface) => surface.u_value <= U_VALUE_TARGETS[measureId]!,
      )
    );
  });
}

export const PV_MEASURE_ID: RenovationMeasureId = "pv";

const DEFAULT_HEAT_PUMP_COP = 3.2;

export function buildECMParams(
  measureIds: readonly RenovationMeasureId[],
  simulated: SimulatedBuilding,
): ECMApplicationParams {
  const { adjustment } = simulated;
  if (adjustment && !adjustment.uni11300Config) {
    throw new Error(
      "Modified building is missing its archetype UNI/TS 11300 settings",
    );
  }
  const elements = measureIds
    .map((measureId) => MEASURE_TO_ELEMENT[measureId])
    .filter((element): element is string => element !== undefined)
    .join(",");

  const commonParams: Partial<ECMCustomBuildingParams & ECMArchetypeParams> =
    {};

  if (elements) {
    commonParams.scenario_elements = elements;
  }

  const hasEnvelope = measureIds.some(
    (measureId) => MEASURE_TO_ELEMENT[measureId] !== undefined,
  );
  const hasPv = measureIds.includes(PV_MEASURE_ID);
  const hasGenerationChange =
    measureIds.includes("condensing-boiler") ||
    measureIds.includes("air-water-heat-pump");

  if (hasPv) {
    const pvKwp = simulatedPvKwp(simulated);
    if (pvKwp === null) {
      throw new Error(
        "PV measure requires a simulated roof area on the estimation",
      );
    }
    commonParams.use_pv = true;
    commonParams.pv_kwp = pvKwp;
    commonParams.pv_tilt_deg = PV_DEFAULTS.tiltDeg;
    commonParams.pv_azimuth_deg = PV_DEFAULTS.azimuthDeg;
    commonParams.pv_use_pvgis = PV_DEFAULTS.usePvgis;
    commonParams.pv_pvgis_loss_percent = PV_DEFAULTS.pvgisLossPercent;
    commonParams.annual_pv_yield_kwh_per_kwp = PV_DEFAULTS.annualYieldKwhPerKwp;
  }

  if (hasGenerationChange && !hasEnvelope && !hasPv) {
    commonParams.include_baseline = true;
  }

  for (const measureId of measureIds) {
    if (measureId === "condensing-boiler") {
      commonParams.uni_generation_mode = "condensing_boiler";
    }
    if (measureId === "air-water-heat-pump") {
      commonParams.use_heat_pump = true;
      commonParams.heat_pump_cop = DEFAULT_HEAT_PUMP_COP;
    }

    const target = U_VALUE_TARGETS[measureId];
    if (target === undefined) {
      continue;
    }

    if (measureId === "wall-insulation") {
      commonParams.u_wall = target;
    }
    if (measureId === "roof-insulation") {
      commonParams.u_roof = target;
    }
    if (measureId === "floor-insulation") {
      commonParams.u_slab = target;
    }
    if (measureId === "windows") {
      commonParams.u_window = target;
    }
  }

  // Forecasting takes coordinates only inside a BUI, so both cases send the full building.
  const sentWithBui = adjustment ?? simulated.atUserLocation;
  return sentWithBui
    ? ({
        bui: simulated.bui,
        system: sentWithBui.system,
        uni11300Config: sentWithBui.uni11300Config,
        ...commonParams,
      } as ECMCustomBuildingParams)
    : ({
        category: simulated.archetype.category,
        country: simulated.archetype.country,
        name: simulated.archetype.name,
        ...commonParams,
      } as ECMArchetypeParams);
}
