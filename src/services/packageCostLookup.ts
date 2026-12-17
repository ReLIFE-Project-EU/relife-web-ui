/**
 * Shared CAPEX/OPEX reference-data lookup.
 *
 * Resolves a renovation package's costs from EU reference data via the
 * Financial lookup, given the package measures plus the building's archetype
 * geometry. Used by HRA (to pre-fill editable cost inputs), PRA (as the cost
 * fallback during portfolio analysis), and RSE (to price archetype/package
 * combinations), so the orchestration lives in one place. A measure with no
 * reference price leaves `capex` null; each caller decides what that means.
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
import { getCountryCode } from "../utils/countries";
import type { EstimatePackageCostsResult, IFinancialService } from "./types";
import type {
  MeasureCost,
  MeasurePriceDetails,
  RenovationMeasureId,
} from "../types/renovation";
import type { PriceDetails, RenovationActionCosts } from "../types/financial";

/** Which costs a lookup retrieves. */
export interface CostParts {
  investment: boolean;
  maintenance: boolean;
}

export interface PackageCostLookupParams {
  /** Raw building country (code or display name); resolved internally. */
  country: string | null | undefined;
  /** Building whose envelope, floor area and PV share are priced. */
  simulated: SimulatedBuilding | null;
  /** Package measures to price. */
  measureIds: RenovationMeasureId[];
  /** Parts to look up; both when omitted. */
  parts?: CostParts;
}

export interface PackageCostLookupResult
  extends Pick<EstimatePackageCostsResult, "capex" | "annualMaintenanceCost"> {
  /** One row per package measure. */
  measureCosts: MeasureCost[];
  /** Measures the reference data has no investment price for. */
  unpricedMeasureIds: RenovationMeasureId[];
}

const ALL_PARTS: CostParts = { investment: true, maintenance: true };

export interface PackageCostLookupDeps {
  financial: Pick<IFinancialService, "estimatePackageCosts">;
}

/**
 * Resolve a renovation package's CAPEX/OPEX from EU reference data. Throws on
 * any unmet precondition (missing location or building, no priceable measures)
 * or request failure so callers can surface it in their own way.
 *
 * Quantities come from the simulated building at the modeled home's share:
 * envelope surfaces, heating capacity, and the PV array.
 */
export async function lookupPackageCosts(
  params: PackageCostLookupParams,
  deps: PackageCostLookupDeps,
): Promise<PackageCostLookupResult> {
  const country = getCountryCode(params.country);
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

  const { investment, maintenance } = params.parts ?? ALL_PARTS;
  const result = await deps.financial.estimatePackageCosts({
    investmentCountry: investment ? country : undefined,
    maintenanceCountry: maintenance ? country : undefined,
    renovationActions,
  });
  const costsByAction = new Map(
    result.actionCosts.map((costs) => [costs.action, costs]),
  );
  const costsOf = (measureId: RenovationMeasureId) => {
    const action = renovationActionNameOf(measureId);
    return action && costsByAction.get(action);
  };

  return {
    capex: result.capex,
    annualMaintenanceCost: result.annualMaintenanceCost,
    measureCosts: params.measureIds.map((measureId) =>
      toMeasureCost(measureId, costsOf(measureId)),
    ),
    unpricedMeasureIds: params.measureIds.filter(
      (measureId) => costsOf(measureId)?.investment_unavailable !== undefined,
    ),
  };
}

/** Names the measures that keep a package from being priced. */
export function unpricedMeasuresMessage(measureNames: string[]): string {
  return `No reference price for ${measureNames.join(", ")}`;
}

/** A measure without a priced row gets nulls. */
function toMeasureCost(
  measureId: RenovationMeasureId,
  costs: RenovationActionCosts | undefined,
): MeasureCost {
  const investment = costs?.investment;
  const annualMaintenanceCost = costs?.annual_maintenance_cost;
  return {
    measureId,
    quantity: investment?.quantity ?? null,
    unitPrice: investment?.unit_price ?? null,
    unit: investment?.unit ?? null,
    cost: investment?.cost ?? null,
    ...(typeof annualMaintenanceCost === "number" && { annualMaintenanceCost }),
    ...(investment?.price_details && {
      priceDetails: toMeasurePriceDetails(investment.price_details),
    }),
  };
}

function toMeasurePriceDetails(details: PriceDetails): MeasurePriceDetails {
  return {
    method: details.method,
    limitations: details.limitations,
    prices: details.prices.map((price) => ({
      unitPrice: price.unit_price,
      material: price.material,
      source: price.source,
      sourceUrl: price.source_url,
    })),
  };
}
