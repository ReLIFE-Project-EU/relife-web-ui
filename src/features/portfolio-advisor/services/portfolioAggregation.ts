/**
 * Portfolio-level aggregation for the PRA results screen.
 *
 * Indicators are combined by their own meaning rather than averaged across
 * buildings: money is summed, ratios are rebuilt from the summed money, and
 * payback comes from the pooled cash-flow series. An optional figure that any
 * contributing building lacks makes the whole total unavailable, so a gap never
 * reads as a smaller number.
 *
 * Parameterised by package id so that several named packages (#69) can each be
 * aggregated over the same building set without changing this function.
 */

import type { BuildingAnalysisResult } from "../context/types";
import { baselineScenarioOf, hasMaintenanceCost } from "./scenarioLookup";
import {
  addOptional,
  aggregatePortfolioContributions,
  newOptionalTotal,
  resolveOptional,
  type PortfolioPackageContribution,
} from "../../../services/portfolioPackageAggregation";
import { appraisedFigures } from "../../../services/savingsState";
import type { PooledPayback } from "../../../utils/financialCalculations";

interface PortfolioCoverage {
  /** Every building the user entered, whether or not it produced a result. */
  totalBuildings: number;
  /** Buildings inside the totals below. */
  contributing: number;
  errored: number;
  rejected: number;
  /** Analysed successfully but missing this package's scenario or its financials. */
  withoutPackage: number;
}

export interface PortfolioPackageAggregate {
  packageId: string;
  coverage: PortfolioCoverage;

  totalCapexEur: number;
  totalNpvEur: number | undefined;
  totalAnnualMaintenanceEur: number | undefined;
  /** False when no building's package has a measure that needs maintenance. */
  hasMaintenanceCost: boolean;

  totalThermalNeedsBeforeKwh: number;
  totalThermalNeedsAfterKwh: number;
  totalDeliveredBeforeKwh: number | undefined;
  totalDeliveredAfterKwh: number | undefined;

  totalAnnualEmissionsBeforeTon: number | undefined;
  totalAnnualEmissionsAfterTon: number | undefined;
  totalEmbodiedCarbonTon: number | undefined;
  totalWholeLifeCarbonTon: number | undefined;

  portfolioRoi: number | undefined;
  portfolioPayback: PooledPayback | undefined;
}

/**
 * A building's pre-renovation figures. The estimate's baseline and the
 * "current" scenario are the same reduction; emissions exist only on the
 * scenario, and thermal need is read from the estimate so rejected buildings
 * still report it.
 */
function baselineFiguresOf(result: BuildingAnalysisResult) {
  const scenario = baselineScenarioOf(result);
  return {
    thermalKwh: result.estimation?.baseline.thermalNeed,
    deliveredKwh: scenario?.deliveredTotal,
    emissionsTon: scenario?.annualEmissionsTonCo2e,
  };
}

export function aggregatePortfolioPackage(input: {
  packageId: string;
  results: BuildingAnalysisResult[];
  totalBuildings: number;
  projectLifetimeYears: number;
}): PortfolioPackageAggregate {
  const { packageId, results, totalBuildings, projectLifetimeYears } = input;

  const coverage: PortfolioCoverage = {
    totalBuildings,
    contributing: 0,
    errored: 0,
    rejected: 0,
    withoutPackage: 0,
  };

  let totalThermalNeedsBeforeKwh = 0;
  let totalThermalNeedsAfterKwh = 0;

  const deliveredBefore = newOptionalTotal();
  const deliveredAfter = newOptionalTotal();
  const emissionsBefore = newOptionalTotal();
  const emissionsAfter = newOptionalTotal();
  const contributions: PortfolioPackageContribution[] = [];

  for (const result of results) {
    if (result.status === "error") {
      coverage.errored++;
      continue;
    }
    if (result.status === "rejected") {
      coverage.rejected++;
      continue;
    }
    if (result.status !== "success") continue;

    const scenario = result.scenarios?.find(
      (candidate) => candidate.id === packageId,
    );
    const financials = result.financialResults;
    if (!scenario || !financials) {
      coverage.withoutPackage++;
      continue;
    }

    coverage.contributing++;
    const baseline = baselineFiguresOf(result);

    contributions.push({
      capexEur: financials.capitalExpenditure,
      annualMaintenanceEur: financials.annualMaintenanceCost,
      appraisal: appraisedFigures(financials),
      embodiedCarbonKgCo2e: scenario.embodiedCarbonKgCo2e,
      annualOperationalEmissionsTonCo2e: scenario.annualEmissionsTonCo2e,
    });

    totalThermalNeedsBeforeKwh += baseline.thermalKwh ?? 0;
    totalThermalNeedsAfterKwh += scenario.annualEnergyNeeds;
    addOptional(deliveredBefore, baseline.deliveredKwh);
    addOptional(deliveredAfter, scenario.deliveredTotal);
    addOptional(emissionsBefore, baseline.emissionsTon);
    addOptional(emissionsAfter, scenario.annualEmissionsTonCo2e);
  }

  const contributors = coverage.contributing;
  const totals = aggregatePortfolioContributions(
    contributions,
    projectLifetimeYears,
  );

  return {
    packageId,
    coverage,
    totalCapexEur: totals.totalCapexEur,
    totalNpvEur: totals.totalNpvEur,
    totalAnnualMaintenanceEur: totals.totalAnnualMaintenanceEur,
    hasMaintenanceCost: results.some(hasMaintenanceCost),
    totalThermalNeedsBeforeKwh,
    totalThermalNeedsAfterKwh,
    totalDeliveredBeforeKwh: resolveOptional(deliveredBefore, contributors),
    totalDeliveredAfterKwh: resolveOptional(deliveredAfter, contributors),
    totalAnnualEmissionsBeforeTon: resolveOptional(
      emissionsBefore,
      contributors,
    ),
    totalAnnualEmissionsAfterTon: resolveOptional(emissionsAfter, contributors),
    totalEmbodiedCarbonTon: totals.totalEmbodiedCarbonTon,
    totalWholeLifeCarbonTon: totals.totalWholeLifeCarbonTon,
    portfolioRoi: totals.portfolioRoi,
    portfolioPayback: totals.portfolioPayback,
  };
}
