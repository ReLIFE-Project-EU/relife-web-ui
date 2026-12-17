import { ServiceType } from "../types/common";
import type {
  ARVRequest,
  ARVResponse,
  BreakEvenInvestmentRequest,
  BreakEvenInvestmentResponse,
  RenovationCostsRequest,
  RenovationCostsResponse,
  RiskAssessmentRequest,
  RiskAssessmentResponse,
} from "../types/financial";
import { createServiceApi, request } from "./client";

export const financial = {
  ...createServiceApi(ServiceType.FINANCIAL),

  /**
   * Perform Monte Carlo risk assessment for energy retrofit project.
   * Runs 10,000 scenarios to assess financial risk and returns.
   */
  assessRisk: (data: RiskAssessmentRequest) =>
    request<RiskAssessmentResponse>("/financial/risk-assessment", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  /** Estimate what a self-funded renovation could cost and still pay for itself. */
  estimateBreakEvenInvestment: (data: BreakEvenInvestmentRequest) =>
    request<BreakEvenInvestmentResponse>("/financial/break-even-investment", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  /**
   * Look up the reference investment and annual maintenance costs of a
   * renovation package. Skips the global loading overlay: callers show their
   * own quiet loader.
   */
  getRenovationCosts: (data: RenovationCostsRequest) =>
    request<RenovationCostsResponse>("/financial/renovation-costs", {
      method: "POST",
      body: JSON.stringify(data),
      skipGlobalLoading: true,
    }),

  /**
   * Calculate After Renovation Value (ARV) for a property.
   * Predicts property value based on characteristics and energy class.
   */
  calculateARV: (data: ARVRequest) =>
    request<ARVResponse>("/financial/arv", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
