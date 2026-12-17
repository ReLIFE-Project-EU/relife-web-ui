/**
 * Shared adapter between the Financial API risk-assessment wire contract and
 * the frontend's internal domain shapes.
 *
 * The endpoint takes a `schemes` array and returns per-scheme results keyed by
 * `scheme_type`. Both wire consumers — `FinancialService` (HRA/PRA) and
 * `rseFinancialService` (RSE) — go through the two pure functions here so the
 * new-shape mapping lives in exactly one place.
 */

import {
  financialMetricConceptIds,
  relifeConcepts,
} from "../constants/relifeConcepts";
import type {
  RiskAssessmentResponse,
  SchemeInput,
  SchemeKpiHistogram,
  SchemePercentiles,
} from "../types/financial";
import type {
  CashFlowData,
  FinancialChartMetadata,
  FinancialRiskIndicator,
  PercentileData,
  RiskAssessmentMetadata,
  RiskAssessmentPercentiles,
  RiskAssessmentPointForecasts,
} from "../types/renovation";

const RISK_INDICATORS: FinancialRiskIndicator[] = [
  "NPV",
  "IRR",
  "ROI",
  "PBP",
  "DPP",
];

/** Histogram x-axis title: the indicator's shared name and display unit. */
function indicatorAxisLabel(indicator: FinancialRiskIndicator): string {
  const concept = relifeConcepts[financialMetricConceptIds[indicator]];
  return `${concept.label} (${concept.unit})`;
}

/** The scheme types the frontend currently emits. */
export type EmittedSchemeType = "equity" | "bank_loan";

/**
 * Build the request `schemes` array from the resolved loan inputs. A positive
 * loan amount selects a bank loan; otherwise the analysis is all-equity.
 */
export function buildSchemes(params: {
  loanAmount: number;
  loanTerm: number;
}): { schemes: SchemeInput[]; schemeType: EmittedSchemeType } {
  if (params.loanAmount > 0 && params.loanTerm > 0) {
    return {
      schemes: [
        {
          scheme_type: "bank_loan",
          loan_amount: Math.round(params.loanAmount),
          term_years: params.loanTerm,
        },
      ],
      schemeType: "bank_loan",
    };
  }
  return { schemes: [{ scheme_type: "equity" }], schemeType: "equity" };
}

/** Internal pieces produced from a single scheme's wire result. */
export interface MappedRiskResult {
  pointForecasts: RiskAssessmentPointForecasts;
  percentiles?: RiskAssessmentPercentiles;
  breakEvenInvestment?: PercentileData;
  probabilities?: Record<string, number>;
  chartMetadata?: Partial<
    Record<FinancialRiskIndicator, FinancialChartMetadata>
  >;
  cashFlowData?: CashFlowData;
  metadata: Pick<
    RiskAssessmentMetadata,
    "n_sims" | "project_lifetime" | "capex"
  >;
}

/**
 * Map the wire response for a single requested scheme into the internal shape.
 * `schemeType` is the scheme we sent (so we read back the matching result);
 * `projectLifetime` is echoed into metadata; `loanTerm` is the bank loan's term.
 */
export function mapWireRiskResponse(
  response: RiskAssessmentResponse,
  params: { schemeType: string; projectLifetime: number; loanTerm?: number },
): MappedRiskResult {
  const scheme = response.results[params.schemeType];
  if (!scheme) {
    throw new Error(
      `Risk-assessment response has no result for scheme "${params.schemeType}". ` +
        `Got: ${Object.keys(response.results).join(", ") || "none"}.`,
    );
  }

  const perc = scheme.summary.percentiles;
  const probabilities = scheme.summary.probabilities;
  const cashflow = scheme.cashflow_distributions;
  const netByYear = cashflow.cash_flows.P50 ?? [];
  const inflowByYear = cashflow.inflows.P50 ?? [];

  const pointForecasts: RiskAssessmentPointForecasts = {
    NPV: perc.NPV?.P50 ?? 0,
    IRR: perc.IRR?.P50 ?? null,
    ROI: perc.ROI?.P50 ?? null,
    PBP: perc.PBP?.P50 ?? 0,
    DPP: perc.DPP?.P50 ?? 0,
    // Derived: the new contract no longer returns these directly. Uses the
    // net series so O&M outflows and loan debt service are accounted for.
    MonthlyAvgSavings: meanOfYears(netByYear) / 12,
    SuccessRate: probabilities["Pr(NPV > 0)"] ?? 0,
  };

  return {
    pointForecasts,
    percentiles: mapPercentiles(perc),
    breakEvenInvestment: toPercentileData(scheme.summary.break_even_investment),
    probabilities,
    chartMetadata: mapChartMetadata(scheme.kpi_histograms),
    cashFlowData: mapCashFlowData(
      cashflow.years,
      netByYear,
      inflowByYear,
      cashflow.outflows.P50 ?? [],
      params.schemeType === "bank_loan" ? (params.loanTerm ?? null) : null,
    ),
    metadata: {
      n_sims: scheme.summary.n_sims,
      project_lifetime: params.projectLifetime,
      capex: (response.metadata.capex as number | undefined) ?? 0,
    },
  };
}

/** Average over the project years (skip year 0, which has no savings). */
function meanOfYears(perYear: number[]): number {
  const years = perYear.slice(1);
  if (years.length === 0) return 0;
  return years.reduce((sum, v) => sum + v, 0) / years.length;
}

function mapPercentiles(
  perc: Record<string, SchemePercentiles>,
): RiskAssessmentPercentiles {
  const out: RiskAssessmentPercentiles = {};
  for (const indicator of RISK_INDICATORS) {
    const data = toPercentileData(perc[indicator]);
    if (data) out[indicator] = data;
  }
  return out;
}

/**
 * The backend sanitizes NaN/Inf to null; a figure with a null percentile has
 * no meaningful range, so it is omitted entirely.
 */
export function toPercentileData(
  p: SchemePercentiles | undefined,
): PercentileData | undefined {
  if (!p || p.P10 == null || p.P50 == null || p.P90 == null) return undefined;
  return { P10: p.P10, P50: p.P50, P90: p.P90 };
}

function mapChartMetadata(
  histograms: Record<string, SchemeKpiHistogram> | undefined,
): Partial<Record<FinancialRiskIndicator, FinancialChartMetadata>> | undefined {
  if (!histograms) return undefined;
  const out: Partial<Record<FinancialRiskIndicator, FinancialChartMetadata>> =
    {};
  for (const indicator of RISK_INDICATORS) {
    const h = histograms[indicator];
    if (!h || h.p10 == null || h.p50 == null || h.p90 == null) continue;
    const centers = binCenters(h.bin_edges);
    const counts = h.feasible_counts.map(
      (feasible, i) => feasible + (h.infeasible_counts[i] ?? 0),
    );
    out[indicator] = {
      bins: { centers, counts, edges: h.bin_edges },
      statistics: {
        ...weightedStats(centers, counts),
        P10: h.p10,
        P50: h.p50,
        P90: h.p90,
      },
      chart_config: {
        xlabel: indicatorAxisLabel(indicator),
        ylabel: "Frequency",
      },
    };
  }
  return out;
}

/** Midpoint of each consecutive edge pair. */
function binCenters(edges: number[]): number[] {
  const centers: number[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    centers.push((edges[i] + edges[i + 1]) / 2);
  }
  return centers;
}

/** Frequency-weighted mean and standard deviation across histogram bins. */
function weightedStats(
  centers: number[],
  counts: number[],
): { mean: number; std: number } {
  const total = counts.reduce((sum, c) => sum + c, 0);
  if (total === 0) return { mean: 0, std: 0 };
  const mean = centers.reduce((sum, c, i) => sum + c * counts[i], 0) / total;
  const variance =
    centers.reduce((sum, c, i) => sum + counts[i] * (c - mean) ** 2, 0) / total;
  return { mean, std: Math.sqrt(variance) };
}

function mapCashFlowData(
  years: number[],
  net: number[],
  inflows: number[],
  outflows: number[],
  loanTerm: number | null,
): CashFlowData {
  let running = 0;
  const cumulative = net.map((value) => {
    running += value;
    return running;
  });
  const year0 = net[0] ?? 0;
  return {
    years,
    initial_investment: year0 < 0 ? -year0 : 0,
    annual_inflows: inflows,
    annual_outflows: outflows,
    annual_net_cash_flow: net,
    cumulative_cash_flow: cumulative,
    loan_term: loanTerm,
  };
}
