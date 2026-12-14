/**
 * Shared CAPEX/OPEX reference-data lookup.
 *
 * Resolves a renovation package's costs from EU reference data via the
 * Financial lookup, given the package measures plus the building's archetype
 * geometry. Used by HRA (to pre-fill editable cost inputs), PRA (as the cost
 * fallback during portfolio analysis), and RSE (to price archetype/package
 * combinations), so the orchestration lives in one place. Callers keep their
 * own concerns around it — HRA the React effect/error-state/dispatch, PRA the
 * audit logging and provenance flags, RSE the per-combination availability
 * classification.
 */

import {
  buildRenovationActions,
  renovationActionNameOf,
} from "./renovationActions";
import {
  envelopeForPricing,
  modeledHeatingCapacityKw,
  modeledPvKwp,
  type SimulatedBuilding,
} from "./simulatedBuilding";
import { surfaceAreasFromBui } from "../utils/archetypeModifier";
import { getCountryDisplayName } from "../utils/countries";
import type { EstimatePackageCostsResult, IFinancialService } from "./types";
import type { MeasureCost, RenovationMeasureId } from "../types/renovation";
import type { CapexBreakdownRow } from "../types/financial";

export interface PackageCostLookupParams {
  /** Raw building country (code or display name); resolved internally. */
  country: string | null | undefined;
  /** Building whose envelope, floor area and PV share are priced. */
  simulated: SimulatedBuilding | null;
  /** Package measures to price. */
  measureIds: RenovationMeasureId[];
  /** Optional evaluation horizon (years). */
  projectLifetime?: number;
}

export interface PackageCostLookupResult extends EstimatePackageCostsResult {
  /** One row per package measure; absent when the service sends no breakdown. */
  measureCosts?: MeasureCost[];
}

export interface PackageCostLookupDeps {
  financial: Pick<IFinancialService, "estimatePackageCosts">;
}

/**
 * Resolve a renovation package's CAPEX/OPEX from EU reference data. Throws on
 * any unmet precondition (missing location or building, no priceable measures)
 * or lookup failure so callers can surface it in their own way.
 *
 * Quantities come from the simulated building at the modeled home's share:
 * envelope surfaces, heating capacity, and the PV array.
 */
export async function lookupPackageCosts(
  params: PackageCostLookupParams,
  deps: PackageCostLookupDeps,
): Promise<PackageCostLookupResult> {
  const country = getCountryDisplayName(params.country);
  if (!country || !params.simulated) {
    throw new Error(
      "Cost estimate unavailable: missing building location or archetype.",
    );
  }

  const renovationActions = buildRenovationActions({
    measureIds: params.measureIds,
    surfaceAreas: surfaceAreasFromBui(envelopeForPricing(params.simulated)),
    heatingKw: modeledHeatingCapacityKw(params.simulated),
    pvKwp: modeledPvKwp(params.simulated),
  });
  if (renovationActions.length === 0) {
    throw new Error("No priceable measures in this package.");
  }

  const result = await deps.financial.estimatePackageCosts({
    country,
    renovationActions,
    projectLifetime: params.projectLifetime,
  });
  return {
    ...result,
    measureCosts:
      result.capexBreakdown &&
      toMeasureCosts(params.measureIds, result.capexBreakdown),
  };
}

/** Pairs each package measure with its priced row; unpriced measures get nulls. */
function toMeasureCosts(
  measureIds: RenovationMeasureId[],
  breakdown: CapexBreakdownRow[],
): MeasureCost[] {
  return measureIds.map((measureId) => {
    const action = renovationActionNameOf(measureId);
    const row = breakdown.find((candidate) => candidate.action === action);
    return {
      measureId,
      quantity: row?.quantity ?? null,
      unitPrice: row?.unit_price ?? null,
      unit: row?.unit ?? null,
      cost: row?.cost ?? null,
    };
  });
}
