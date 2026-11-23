import type { AppraisedPackage } from "../../../types/renovation";
import type {
  RSEExpandedPortfolioSelection,
  RSEFinancialResult,
  RSEPackageAggregate,
  RSEPackageId,
  RSERenovationGoal,
  RSESimulationResult,
} from "../types";
import {
  aggregatePortfolioContributions,
  isFiniteNumber,
  type PortfolioPackageContribution,
} from "../../../services/portfolioPackageAggregation";
import { rseArchetypePackageKey, rseArchetypeKey } from "./rseKeys";

export interface RSEPackageAggregationInput {
  packageId: RSEPackageId;
  portfolio: RSEExpandedPortfolioSelection[];
  simulations: RSESimulationResult[];
  financials: RSEFinancialResult[];
  goal: RSERenovationGoal;
  /** Horizon for lifetime carbon; the same lifetime the ranking uses. */
  projectLifetimeYears: number;
}

export function aggregatePackage(
  input: RSEPackageAggregationInput,
): RSEPackageAggregate {
  const simulationsByKey = new Map(
    input.simulations.map((result) => [
      rseArchetypePackageKey(result.archetype, result.packageId),
      result,
    ]),
  );
  const financialsByKey = new Map(
    input.financials.map((result) => [
      rseArchetypePackageKey(result.archetype, result.packageId),
      result,
    ]),
  );

  let totalAnnualEnergySavingsKwh = 0;
  let totalAnnualCo2ReductionTon = 0;
  const contributions: PortfolioPackageContribution[] = [];
  const perArchetypeAppraisals: Record<string, AppraisedPackage> = {};

  for (const selection of input.portfolio) {
    const key = rseArchetypePackageKey(selection.archetype, input.packageId);
    const simulation = simulationsByKey.get(key);
    const financial = financialsByKey.get(key);

    if (!simulation || !financial) {
      throw new Error(
        `Cannot aggregate unavailable RSE result for ${key}. Workflow should block unavailable combinations first.`,
      );
    }

    const buildingCount = selection.buildingCount;
    totalAnnualEnergySavingsKwh +=
      simulation.annualEnergySavingsKwh * buildingCount;
    totalAnnualCo2ReductionTon +=
      simulation.annualCo2ReductionTon * buildingCount;

    contributions.push({
      count: buildingCount,
      capexEur: financial.capexEur,
      effectiveCapexEur: financial.effectiveCapexEur,
      annualMaintenanceEur: financial.annualMaintenanceEur,
      appraisal: financial.appraisal,
      embodiedCarbonKgCo2e: financial.embodiedCarbonKgCo2e,
      annualOperationalEmissionsTonCo2e:
        simulation.renovatedAnnualEmissionsTonCo2eq,
    });

    if (financial.appraisal) {
      perArchetypeAppraisals[rseArchetypeKey(selection.archetype)] =
        financial.appraisal;
    }
  }

  const totals = aggregatePortfolioContributions(
    contributions,
    input.projectLifetimeYears,
  );
  const { totalBuildings, totalCapexEur, totalEffectiveCapexEur } = totals;

  const aggregate: RSEPackageAggregate = {
    packageId: input.packageId,
    totalBuildings,
    totalCapexEur,
    totalEffectiveCapexEur,
    totalAnnualMaintenanceEur: totals.totalAnnualMaintenanceEur ?? 0,
    totalAnnualEnergySavingsKwh,
    totalAnnualCo2ReductionTon,
    totalEmbodiedCarbonTon: totals.totalEmbodiedCarbonTon,
    totalWholeLifeCarbonTon: totals.totalWholeLifeCarbonTon,
    energySavedPerEur: divideOrZero(
      totalAnnualEnergySavingsKwh,
      totalEffectiveCapexEur,
    ),
    co2ReducedTonPerEur: divideOrZero(
      totalAnnualCo2ReductionTon,
      totalEffectiveCapexEur,
    ),
    financialIndicators: {
      aggregateNPV: totals.totalNpvEur,
      aggregateROI: totals.portfolioRoi,
      aggregatePayback: totals.portfolioPayback,
      perArchetypeAppraisals:
        Object.keys(perArchetypeAppraisals).length > 0
          ? perArchetypeAppraisals
          : undefined,
    },
  };

  if (input.goal.kind === "financial") {
    // Budget fit compares against the post-subsidy cost: the budget is defined
    // as the owner's share, with any subsidy funded from outside it, so a
    // subsidy makes the budget reach further. Stated for the reader in the
    // `rse-renovatable-buildings` concept caveat. (Were the subsidy drawn from
    // this same budget, gross CAPEX would apply instead and a subsidy would not
    // change reach at all.)
    const equivalent = divideOrZero(
      totalBuildings * input.goal.maxBudgetEur,
      totalEffectiveCapexEur,
    );
    aggregate.renovatableBuildingEquivalent = Math.min(
      totalBuildings,
      equivalent,
    );
    aggregate.renovatableBuildingsWithinBudget = Math.floor(
      aggregate.renovatableBuildingEquivalent,
    );
  }

  return aggregate;
}

function divideOrZero(numerator: number, denominator: number): number {
  if (!isFiniteNumber(numerator) || !isFiniteNumber(denominator)) {
    return 0;
  }
  return denominator > 0 ? numerator / denominator : 0;
}
