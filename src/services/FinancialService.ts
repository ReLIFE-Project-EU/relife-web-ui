/**
 * Real Financial Service Implementation
 * Calls the Financial API for ARV and the CAPEX/OPEX lookup, and runs the
 * package appraisal (see packageAppraisal.ts) for each renovation package.
 *
 * The output level is parameterized via constructor to support different tools:
 * - HRA (Home Renovation Assistant): uses "private" output level
 * - PRA (Portfolio Renovation Advisor): may use "professional" or higher
 *
 * Align with relife-financial-service (verify in repo).
 */

import { financial } from "../api";
import type {
  ARVResult,
  ArvUnavailableReason,
  BreakEvenEstimate,
  BuildingInfo,
  FinancialResults,
  ScenarioId,
} from "../types/renovation";
import {
  deriveConstructionYear,
  fromAPIEnergyClass,
  toAPIPropertyType,
  type APIEnergyClass,
  type OutputLevel,
} from "../utils/apiMappings";
import { APIError } from "../types/common";
import type {
  ARVRequest,
  CalculateFinancialScenariosRequest,
  EstimateBreakEvenScenariosRequest,
  EstimatePackageCostsRequest,
  EstimatePackageCostsResult,
  IFinancialService,
} from "./types";
import { auditLog, type AuditCtx } from "../utils/auditLogger";
import { ENERGY_TARIFF_DEFAULTS } from "./carrierSavingsService";
import { resolveEpcRatingIntensity } from "./energyUtils";
import { normalizeArvFloorFields } from "../utils/buildingFloorNumbers";
import { appraisePackage, estimateBreakEven } from "./packageAppraisal";

const HTTP_BAD_REQUEST_STATUS = 400;
const HTTP_UNPROCESSABLE_ENTITY_STATUS = 422;
const ARV_UNKNOWN_TARGET_COUNTRY_PATTERN = /unknown target_country/i;
/**
 * The ARV model reads "renovated in the last 5 years" as a general refurbishment
 * signal. These tools model an energy retrofit only, so the baseline and the
 * renovated valuation both assume no recent refurbishment, leaving the energy
 * class as the only difference between them. Set on every request by
 * buildArvRequestBase so the two cannot diverge.
 */
const ARV_RENOVATED_LAST_5_YEARS = false;

type ArvRequestBase = Pick<
  ARVRequest,
  | "lat"
  | "lng"
  | "floor_area"
  | "construction_year"
  | "floor_number"
  | "number_of_floors"
  | "property_type"
  | "target_country"
  | "renovated_last_5_years"
>;

interface ArvAttemptResult {
  result: ARVResult | null;
  unavailableReason?: ArvUnavailableReason;
}

function resolveConstructionYear(building: BuildingInfo): number {
  return (
    building.constructionYear ??
    deriveConstructionYear(building.constructionPeriod)
  );
}

/**
 * Energy intensity (kWh/m²/year) sent to the ARV model as `energy_consumption_*`.
 *
 * The ARV model resolves a national EPC class from this value, so it uses the
 * EPC rating basis: primary energy, falling back to delivered then thermal
 * demand.
 */
function resolveArvEnergyIntensity(
  source: {
    primaryEnergy?: number;
    deliveredTotal?: number;
    annualEnergyNeeds: number;
  },
  floorArea: number,
): number {
  return resolveEpcRatingIntensity(source, floorArea).intensity;
}

/** Null without the user's own location: the ARV values that property, not a catalogue point. */
function buildArvRequestBase(
  building: BuildingInfo,
  floorArea: number,
): ArvRequestBase | null {
  if (building.lat === null || building.lng === null) return null;
  return {
    lat: building.lat,
    lng: building.lng,
    floor_area: floorArea,
    construction_year: resolveConstructionYear(building),
    ...normalizeArvFloorFields({
      numberOfFloors: building.numberOfFloors,
      floorNumber: building.floorNumber,
    }),
    property_type: toAPIPropertyType(building.buildingType),
    target_country: building.country,
    renovated_last_5_years: ARV_RENOVATED_LAST_5_YEARS,
  };
}

function stringifyArvError(error: APIError): string {
  return [
    error.statusText,
    error.message,
    error.validationErrors ? JSON.stringify(error.validationErrors) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function classifyArvUnavailableReason(error: unknown): ArvUnavailableReason {
  if (error instanceof APIError) {
    const errorText = stringifyArvError(error);

    if (
      error.status === HTTP_BAD_REQUEST_STATUS &&
      ARV_UNKNOWN_TARGET_COUNTRY_PATTERN.test(errorText)
    ) {
      return "unsupported-country";
    }

    if (error.status === HTTP_UNPROCESSABLE_ENTITY_STATUS) {
      return "invalid-request";
    }
  }

  return "api-error";
}

export class FinancialService implements IFinancialService {
  private readonly outputLevel: OutputLevel;

  constructor(outputLevel: OutputLevel = "private") {
    this.outputLevel = outputLevel;
  }

  /**
   * Calculate After Renovation Value (ARV) via POST /arv
   */
  async calculateARV(request: ARVRequest): Promise<ARVResult> {
    const response = await financial.calculateARV({
      lat: request.lat,
      lng: request.lng,
      floor_area: request.floor_area,
      construction_year: request.construction_year,
      floor_number: request.floor_number,
      number_of_floors: request.number_of_floors,
      property_type: request.property_type,
      target_country: request.target_country,
      energy_consumption_before: request.energy_consumption_before,
      energy_consumption_after: request.energy_consumption_after,
      renovated_last_5_years:
        request.renovated_last_5_years ?? ARV_RENOVATED_LAST_5_YEARS,
    });

    return {
      pricePerSqm: response.after.price_per_sqm,
      totalPrice: response.after.total_price,
      floorArea: response.floor_area,
      energyClass: fromAPIEnergyClass(
        response.after.greek_epc_class as APIEnergyClass,
      ),
      priceIncreasePct: response.uplift?.price_increase_pct,
      metadata: {
        ...response.metadata,
        before: response.before,
        epcResolution: response.after.epc_resolution,
      },
    };
  }

  /**
   * Best-effort ARV: ARV is a standalone, non-critical metric (not an input to
   * NPV/IRR/ROI/payback). Some countries are not supported by the ARV model
   * (e.g. Poland → 400), so a failure here must not abort the financial run.
   * Returns null and records a warn instead of throwing.
   */
  private async tryCalculateARV(
    request: ARVRequest,
    auditCtx?: AuditCtx,
  ): Promise<ArvAttemptResult> {
    try {
      return { result: await this.calculateARV(request) };
    } catch (error) {
      const unavailableReason = classifyArvUnavailableReason(error);
      auditLog.warn(
        "financial",
        "financial.arv.skipped",
        {
          targetCountry: request.target_country,
          reason: unavailableReason,
          apiStatus: error instanceof APIError ? error.status : undefined,
          message: error instanceof Error ? error.message : String(error),
        },
        auditCtx,
      );
      return { result: null, unavailableReason };
    }
  }

  /** Look up a package's reference costs; missing prices come back as nulls. */
  async estimatePackageCosts(
    request: EstimatePackageCostsRequest,
  ): Promise<EstimatePackageCostsResult> {
    const wire = await financial.getRenovationCosts({
      investment_country: request.investmentCountry,
      maintenance_country: request.maintenanceCountry,
      renovation_actions: request.renovationActions,
    });
    return {
      capex: wire.investment_total ?? null,
      annualMaintenanceCost: wire.annual_maintenance_total ?? null,
      actionCosts: wire.renovation_actions,
    };
  }

  /**
   * Calculate ARV and the package appraisal for every renovation package. The
   * baseline is input only: it has no package appraisal.
   */
  async calculateForAllScenarios(
    request: CalculateFinancialScenariosRequest,
  ): Promise<Record<ScenarioId, FinancialResults>> {
    const {
      scenarios,
      fundingOptions: resolvedFundingOptions,
      floorArea: resolvedFloorArea,
      packageFinancialInputs: resolvedPackageFinancialInputs,
      building: resolvedBuilding,
      financialAssumptions: resolvedFinancialAssumptions,
      auditCtx: parentAuditCtx,
    } = request;
    const results: Record<string, FinancialResults> = {};
    const gasTariffEurPerKwh =
      resolvedFinancialAssumptions?.gasTariffEurPerKwh ??
      ENERGY_TARIFF_DEFAULTS.gasEurPerKwh;
    const electricityTariffEurPerKwh =
      resolvedFinancialAssumptions.electricityTariffEurPerKwh;

    // The "current" scenario is re-simulated through the ECM engine by
    // RenovationService, so energy savings compare like-for-like against the
    // renovated scenarios (same engine). Use it — not the energy-estimation
    // result — as the baseline for carrier savings and the ARV "before" basis.
    const baselineScenario = scenarios.find(
      (scenario) => scenario.id === "current",
    );
    if (!baselineScenario) {
      throw new Error(
        "Financial calculation requires a baseline 'current' scenario",
      );
    }

    auditLog.info(
      "financial",
      "financial.run.start",
      {
        outputLevel: this.outputLevel,
        scenarioIds: scenarios.map((s) => s.id),
        floorArea: resolvedFloorArea,
        projectLifetime: resolvedBuilding.projectLifetime,
        financingType: resolvedFundingOptions.financingType,
        gasTariffEurPerKwh,
        electricityReferencePriceEurPerKwh: electricityTariffEurPerKwh,
      },
      parentAuditCtx,
    );

    const arvRequestBase = buildArvRequestBase(
      resolvedBuilding,
      resolvedFloorArea,
    );
    if (!arvRequestBase) {
      auditLog.warn(
        "financial",
        "financial.arv.skipped",
        { reason: "missing-location" },
        parentAuditCtx,
      );
    }

    const baselineEnergyIntensity = resolveArvEnergyIntensity(
      {
        primaryEnergy: baselineScenario.primaryEnergy,
        deliveredTotal: baselineScenario.deliveredTotal,
        annualEnergyNeeds: baselineScenario.annualEnergyNeeds,
      },
      resolvedFloorArea,
    );

    for (const scenario of scenarios) {
      if (scenario === baselineScenario) continue;
      const auditCtx = parentAuditCtx?.child({ scenarioId: scenario.id });
      auditLog.info(
        "financial",
        "financial.scenario.start",
        {
          scenarioId: scenario.id,
          measureIds: scenario.measureIds,
        },
        auditCtx,
      );

      const packageInput = resolvedPackageFinancialInputs[scenario.id];
      if (
        !packageInput ||
        packageInput.capex === null ||
        packageInput.capex <= 0
      ) {
        throw new Error(`Missing CAPEX for scenario ${scenario.id}`);
      }
      if (
        packageInput.annualMaintenanceCost === null ||
        packageInput.annualMaintenanceCost < 0
      ) {
        throw new Error(
          `Missing annual maintenance cost for scenario ${scenario.id}`,
        );
      }

      // ARV Request for renovated scenario
      const arvRequest: ARVRequest | null = arvRequestBase && {
        ...arvRequestBase,
        energy_consumption_before: baselineEnergyIntensity,
        energy_consumption_after: resolveArvEnergyIntensity(
          {
            primaryEnergy: scenario.primaryEnergy,
            deliveredTotal: scenario.deliveredTotal,
            annualEnergyNeeds: scenario.annualEnergyNeeds,
          },
          resolvedFloorArea,
        ),
      };
      if (arvRequest) {
        auditLog.debug(
          "financial",
          "financial.arv.request",
          { request: arvRequest as unknown as Record<string, unknown> },
          auditCtx,
        );
      }

      const [arvAttempt, { effectiveCapex, appraisal }] = await Promise.all([
        arvRequest
          ? this.tryCalculateARV(arvRequest, auditCtx)
          : Promise.resolve<ArvAttemptResult>({
              result: null,
              unavailableReason: "missing-location",
            }),
        appraisePackage({
          capex: packageInput.capex,
          annualMaintenanceCost: packageInput.annualMaintenanceCost,
          funding: resolvedFundingOptions,
          projectLifetime: resolvedBuilding.projectLifetime,
          baselineCarriers: baselineScenario.carrierBreakdown,
          packageCarriers: scenario.carrierBreakdown,
          gasTariffEurPerKwh,
          electricityTariffEurPerKwh,
          outputLevel: this.outputLevel,
          auditCtx,
        }),
      ]);
      const arvResult = arvAttempt.result;

      const scenarioResults: FinancialResults = {
        arv: arvResult,
        ...(arvAttempt.unavailableReason
          ? { arvUnavailableReason: arvAttempt.unavailableReason }
          : {}),
        appraisal,
        capitalExpenditure: Math.round(effectiveCapex),
        annualMaintenanceCost: packageInput.annualMaintenanceCost,
        afterRenovationValue: arvResult?.totalPrice ?? null,
      };
      results[scenario.id] = scenarioResults;

      const appraised = appraisal.kind === "appraised" ? appraisal : undefined;
      auditLog.info(
        "financial",
        "financial.scenario.end",
        {
          scenarioId: scenario.id,
          capitalExpenditure: scenarioResults.capitalExpenditure,
          annualMaintenanceCost: scenarioResults.annualMaintenanceCost,
          monthlyAvgSavings: appraised?.pointForecasts.MonthlyAvgSavings,
          netPresentValue: appraised?.pointForecasts.NPV,
          returnOnInvestment: appraised?.pointForecasts.ROI,
          paybackTime: appraised?.pointForecasts.PBP,
          afterRenovationValue: scenarioResults.afterRenovationValue,
          arvEnergyClass: arvResult?.energyClass,
          riskComputed: appraised !== undefined,
          cashFlowTimeline: appraised?.cashFlowData !== undefined,
          probabilityKeys: appraised?.probabilities
            ? Object.keys(appraised.probabilities)
            : undefined,
        },
        auditCtx,
      );
    }

    auditLog.info(
      "financial",
      "financial.run.end",
      {
        scenarioIds: scenarios.map((s) => s.id),
      },
      parentAuditCtx,
    );

    return results as Record<ScenarioId, FinancialResults>;
  }

  async estimateBreakEvenForAllScenarios(
    request: EstimateBreakEvenScenariosRequest,
  ): Promise<Record<ScenarioId, BreakEvenEstimate>> {
    const { scenarios, building, auditCtx: parentAuditCtx } = request;
    const { gasTariffEurPerKwh = ENERGY_TARIFF_DEFAULTS.gasEurPerKwh } =
      request.financialAssumptions;
    const { electricityTariffEurPerKwh } = request.financialAssumptions;
    const baselineScenario = scenarios.find(
      (scenario) => scenario.id === "current",
    );
    if (!baselineScenario) {
      throw new Error(
        "Financial calculation requires a baseline 'current' scenario",
      );
    }

    auditLog.info(
      "financial",
      "financial.run.start",
      {
        analysis: "break-even",
        scenarioIds: scenarios.map((s) => s.id),
        projectLifetime: building.projectLifetime,
        gasTariffEurPerKwh,
        electricityReferencePriceEurPerKwh: electricityTariffEurPerKwh,
      },
      parentAuditCtx,
    );

    const estimates: Record<ScenarioId, BreakEvenEstimate> = {};
    for (const scenario of scenarios) {
      if (scenario === baselineScenario) continue;
      const annualMaintenanceCost =
        request.packageFinancialInputs[scenario.id]?.annualMaintenanceCost;
      if (
        annualMaintenanceCost === null ||
        annualMaintenanceCost === undefined ||
        annualMaintenanceCost < 0
      ) {
        throw new Error(
          `Missing annual maintenance cost for scenario ${scenario.id}`,
        );
      }

      const auditCtx = parentAuditCtx?.child({ scenarioId: scenario.id });
      const estimate = await estimateBreakEven({
        annualMaintenanceCost,
        projectLifetime: building.projectLifetime,
        baselineCarriers: baselineScenario.carrierBreakdown,
        packageCarriers: scenario.carrierBreakdown,
        gasTariffEurPerKwh,
        electricityTariffEurPerKwh,
        auditCtx,
      });
      estimates[scenario.id] = estimate;
      auditLog.info(
        "financial",
        "financial.break_even.end",
        estimate,
        auditCtx,
      );
    }

    auditLog.info(
      "financial",
      "financial.run.end",
      { scenarioIds: scenarios.map((s) => s.id) },
      parentAuditCtx,
    );
    return estimates;
  }
}
