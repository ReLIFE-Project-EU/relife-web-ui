/** HRA package costs: an amount the user typed wins over its estimate. */

import { hasMaintainedMeasure } from "../../../services/renovationActions";
import type { AnalysisLevel } from "../context/types";
import type {
  MeasureCost,
  PackageFinancialInputsById,
  RenovationMeasureId,
  RenovationPackage,
} from "../../../types/renovation";

/** Amounts typed by the user; an absent field falls back to the estimate. */
export interface CostQuote {
  investment?: number;
  annualMaintenance?: number;
}

export type CostField = keyof CostQuote;

/** Reference estimate of one package, one row per measure. */
export interface PackageCostEstimate {
  measureCosts: MeasureCost[];
  /** Measures the reference data has no investment price for. */
  unpricedMeasureIds: RenovationMeasureId[];
}

/** Everything a package's costs are resolved from. */
export interface CostInputs {
  /** Typed once per measure and reused by every package that includes it. */
  measureQuotes: Partial<Record<RenovationMeasureId, CostQuote>>;
  /** Whole-package amounts, keyed by package id. */
  packageQuotes: Partial<Record<string, CostQuote>>;
  /** Keyed by package id. */
  packageCostEstimates: Record<string, PackageCostEstimate>;
}

/** Where an amount comes from; "mixed" is a total of both kinds. */
export type CostSource = "user" | "estimate" | "mixed";

export interface ResolvedAmount {
  /** Null while the amount is still missing. */
  value: number | null;
  /** Null for a missing amount and for one nobody supplied. */
  source: CostSource | null;
}

export type ResolvedCosts = Record<CostField, ResolvedAmount>;

const COST_FIELDS: readonly CostField[] = ["investment", "annualMaintenance"];

/** The amounts each analysis needs from the user. */
export const ANALYSIS_COST_FIELDS: Record<AnalysisLevel, readonly CostField[]> =
  {
    "break-even": ["annualMaintenance"],
    assessment: COST_FIELDS,
  };

const MISSING: ResolvedAmount = { value: null, source: null };
/** Maintenance of a measure that needs none. */
const NOT_APPLICABLE: ResolvedAmount = { value: 0, source: null };

function perField(
  resolve: (field: CostField) => ResolvedAmount,
): ResolvedCosts {
  return {
    investment: resolve("investment"),
    annualMaintenance: resolve("annualMaintenance"),
  };
}

function estimatedAmount(row: MeasureCost, field: CostField): number | null {
  const amount = field === "investment" ? row.cost : row.annualMaintenanceCost;
  return amount ?? null;
}

/** A measure's estimate row: the package's own, else any other package's. */
export function measureEstimate(
  measureId: RenovationMeasureId,
  inputs: Pick<CostInputs, "packageCostEstimates">,
  packageId?: string,
): MeasureCost | undefined {
  const estimates = inputs.packageCostEstimates;
  const own = packageId === undefined ? undefined : estimates[packageId];
  for (const estimate of [own, ...Object.values(estimates)]) {
    const row = estimate?.measureCosts.find(
      (candidate) => candidate.measureId === measureId,
    );
    if (row) return row;
  }
  return undefined;
}

/** Costs of one measure, as priced within `packageId` when given. */
export function resolveMeasureCosts(
  measureId: RenovationMeasureId,
  inputs: CostInputs,
  packageId?: string,
): ResolvedCosts {
  const quote = inputs.measureQuotes[measureId];
  const estimate = measureEstimate(measureId, inputs, packageId);

  const resolve = (field: CostField): ResolvedAmount => {
    const typed = quote?.[field];
    if (typed !== undefined) return { value: typed, source: "user" };

    const estimated = estimate && estimatedAmount(estimate, field);
    if (typeof estimated === "number") {
      return { value: estimated, source: "estimate" };
    }
    return field === "annualMaintenance" && !hasMaintainedMeasure([measureId])
      ? NOT_APPLICABLE
      : MISSING;
  };

  return perField(resolve);
}

function total(amounts: ResolvedAmount[]): ResolvedAmount {
  let value = 0;
  const sources = new Set<CostSource>();
  for (const amount of amounts) {
    if (amount.value === null) return MISSING;
    value += amount.value;
    if (amount.source) sources.add(amount.source);
  }
  const [first = null] = sources;
  return { value, source: sources.size > 1 ? "mixed" : first };
}

/** A package quote wins over the sum of its measures, per field. */
export function resolvePackageCosts(
  pkg: RenovationPackage,
  inputs: CostInputs,
): ResolvedCosts {
  const quote = inputs.packageQuotes[pkg.id];
  const measures = pkg.measureIds.map((measureId) =>
    resolveMeasureCosts(measureId, inputs, pkg.id),
  );

  const resolve = (field: CostField): ResolvedAmount => {
    const typed = quote?.[field];
    return typed !== undefined
      ? { value: typed, source: "user" }
      : total(measures.map((measure) => measure[field]));
  };

  return perField(resolve);
}

/** Selected-package measures the lookup could not price and nobody has filled in. */
export function unpricedMeasures(
  measureIds: RenovationMeasureId[],
  inputs: CostInputs,
): RenovationMeasureId[] {
  const unpriced = new Set(
    Object.values(inputs.packageCostEstimates).flatMap(
      (estimate) => estimate.unpricedMeasureIds,
    ),
  );
  return measureIds.filter(
    (measureId) =>
      unpriced.has(measureId) &&
      resolveMeasureCosts(measureId, inputs).investment.value === null,
  );
}

/** Whether a package has the costs its analysis needs: `fields` of them. */
export function hasAssessableCosts(
  costs: ResolvedCosts,
  fields: readonly CostField[] = COST_FIELDS,
): boolean {
  const { investment, annualMaintenance } = costs;
  const needsInvestment = fields.includes("investment");
  return (
    (!needsInvestment || (investment.value !== null && investment.value > 0)) &&
    annualMaintenance.value !== null &&
    annualMaintenance.value >= 0
  );
}

/** Resolved costs in the shape the financial assessment takes. */
export function toPackageFinancialInputs(
  packages: RenovationPackage[],
  inputs: CostInputs,
): PackageFinancialInputsById {
  return Object.fromEntries(
    packages.map((pkg) => {
      const costs = resolvePackageCosts(pkg, inputs);
      return [
        pkg.id,
        {
          capex: costs.investment.value,
          annualMaintenanceCost: costs.annualMaintenance.value,
        },
      ];
    }),
  );
}

/** Returns `quotes` with one amount of one entry set, or removed when null. */
export function withQuote<Key extends string>(
  quotes: Partial<Record<Key, CostQuote>>,
  key: Key,
  field: CostField,
  value: number | null,
): Partial<Record<Key, CostQuote>> {
  return {
    ...quotes,
    [key]: { ...quotes[key], [field]: value ?? undefined },
  };
}

/** Whether the user has typed any amount. */
export function hasAnyQuote(
  inputs: Pick<CostInputs, "measureQuotes" | "packageQuotes">,
): boolean {
  return [
    ...Object.values(inputs.measureQuotes),
    ...Object.values(inputs.packageQuotes),
  ].some((quote) => COST_FIELDS.some((field) => quote?.[field] !== undefined));
}
