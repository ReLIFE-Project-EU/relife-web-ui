import type { AppraisedPackage } from "../types/renovation";
import {
  computePooledPayback,
  type PooledPayback,
} from "../utils/financialCalculations";
import { computeLifetimeCarbonKgCo2e } from "./carrierSavingsService";

const KG_PER_TONNE = 1000;

/** Running sum that turns unavailable as soon as one contributor lacks a value. */
export interface OptionalTotal {
  sum: number;
  complete: boolean;
}

export function newOptionalTotal(): OptionalTotal {
  return { sum: 0, complete: true };
}

export function addOptional(
  total: OptionalTotal,
  value: number | null | undefined,
): void {
  if (isFiniteNumber(value)) {
    total.sum += value;
  } else {
    total.complete = false;
  }
}

export function resolveOptional(
  total: OptionalTotal,
  contributors: number,
): number | undefined {
  return total.complete && contributors > 0 ? total.sum : undefined;
}

export function isFiniteNumber(
  value: number | null | undefined,
): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export interface PortfolioPackageContribution {
  /** Number of identical buildings this entry represents (defaults to 1). */
  count?: number;
  capexEur: number;
  /** Post-subsidy CAPEX used to weight ROI; defaults to `capexEur`. */
  effectiveCapexEur?: number;
  annualMaintenanceEur?: number;
  appraisal?: AppraisedPackage;
  embodiedCarbonKgCo2e?: number;
  annualOperationalEmissionsTonCo2e?: number;
}

export interface PortfolioFinancialAndCarbonTotals {
  totalBuildings: number;
  totalCapexEur: number;
  totalEffectiveCapexEur: number;
  totalAnnualMaintenanceEur: number | undefined;
  totalNpvEur: number | undefined;
  portfolioRoi: number | undefined;
  portfolioPayback: PooledPayback | undefined;
  totalEmbodiedCarbonTon: number | undefined;
  totalWholeLifeCarbonTon: number | undefined;
}

/**
 * Combines per-building or per-archetype package figures across a portfolio:
 * money and carbon are summed by building count, ROI is rebuilt from
 * effective-CAPEX-weighted net profit, and payback comes from the pooled
 * annual net cash-flow series.
 */
export function aggregatePortfolioContributions(
  contributions: Iterable<PortfolioPackageContribution>,
  projectLifetimeYears: number,
): PortfolioFinancialAndCarbonTotals {
  let contributors = 0;
  let totalBuildings = 0;
  let totalCapexEur = 0;
  let totalEffectiveCapexEur = 0;

  const maintenance = newOptionalTotal();
  const npv = newOptionalTotal();
  const netProfit = newOptionalTotal();
  const embodiedCarbon = newOptionalTotal();
  const wholeLifeCarbon = newOptionalTotal();
  const cashFlowContributions: Array<{
    netByYear: number[];
    count: number;
  } | null> = [];

  for (const item of contributions) {
    const count = item.count ?? 1;
    const effectiveCapexEur = item.effectiveCapexEur ?? item.capexEur;

    contributors++;
    totalBuildings += count;
    totalCapexEur += item.capexEur * count;
    totalEffectiveCapexEur += effectiveCapexEur * count;

    addOptional(
      maintenance,
      isFiniteNumber(item.annualMaintenanceEur)
        ? item.annualMaintenanceEur * count
        : undefined,
    );

    const forecasts = item.appraisal?.pointForecasts;
    addOptional(
      npv,
      isFiniteNumber(forecasts?.NPV) ? forecasts.NPV * count : undefined,
    );
    addOptional(
      netProfit,
      isFiniteNumber(forecasts?.ROI)
        ? forecasts.ROI * effectiveCapexEur * count
        : undefined,
    );

    const netByYear = item.appraisal?.cashFlowData?.annual_net_cash_flow;
    cashFlowContributions.push(netByYear ? { netByYear, count } : null);

    addOptional(
      embodiedCarbon,
      isFiniteNumber(item.embodiedCarbonKgCo2e)
        ? (item.embodiedCarbonKgCo2e / KG_PER_TONNE) * count
        : undefined,
    );
    const wholeLifeKgCo2e = computeLifetimeCarbonKgCo2e({
      embodiedCarbonKgCo2e: item.embodiedCarbonKgCo2e,
      annualOperationalEmissionsTonCo2e: item.annualOperationalEmissionsTonCo2e,
      projectLifetimeYears,
    });
    addOptional(
      wholeLifeCarbon,
      isFiniteNumber(wholeLifeKgCo2e)
        ? (wholeLifeKgCo2e / KG_PER_TONNE) * count
        : undefined,
    );
  }

  const netProfitEur = resolveOptional(netProfit, contributors);

  return {
    totalBuildings,
    totalCapexEur,
    totalEffectiveCapexEur,
    totalAnnualMaintenanceEur: resolveOptional(maintenance, contributors),
    totalNpvEur: resolveOptional(npv, contributors),
    portfolioRoi:
      netProfitEur !== undefined && totalEffectiveCapexEur > 0
        ? netProfitEur / totalEffectiveCapexEur
        : undefined,
    portfolioPayback: computePooledPayback(cashFlowContributions),
    totalEmbodiedCarbonTon: resolveOptional(embodiedCarbon, contributors),
    totalWholeLifeCarbonTon: resolveOptional(wholeLifeCarbon, contributors),
  };
}
