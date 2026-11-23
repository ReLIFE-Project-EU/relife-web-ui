import {
  buildRSECacheAvailability,
  rseCacheApi,
  type RSECacheAvailability,
  type RSECacheMatrixRequest,
  type RSEPublishedCacheVersion,
} from "../api/rseCacheApi";
import {
  RSE_MVP_PACKAGE_MEASURE_IDS,
  RSE_UNAVAILABLE_REASONS,
  type RSEUnavailableReason,
} from "../constants";
import {
  MEASURE_TO_ELEMENT,
  PV_MEASURE_ID,
} from "../../../services/renovationEcmParams";
import { extractCarrierSourceBreakdown } from "../../../services/carrierSavingsService";
import { splitCarriers } from "../../../services/scenarioEnergy";
import {
  energyScaleFactor,
  simulatedFloorArea,
} from "../../../services/simulatedBuilding";
import type { UNI11300Results } from "../../../types/forecasting";
import type {
  RSEArchetypeRef,
  RSEExpandedPortfolioSelection,
  RSEForecastingCacheEntry,
  RSESimulationResult,
} from "../types";

/** What `normalizeEntry` needs from a portfolio row to scale the entry. */
export type RSENormalizationTarget = Pick<
  RSEExpandedPortfolioSelection,
  "simulated"
>;

type RSECacheApiClient = {
  getPublishedVersion(): Promise<RSEPublishedCacheVersion>;
  listEntries(
    request: RSECacheMatrixRequest,
  ): Promise<RSEForecastingCacheEntry[]>;
  listCachedArchetypeRefs(cacheVersion?: string): Promise<RSEArchetypeRef[]>;
};

const ENERGY_DELTA_EPSILON_KWH = 0.001;

export class RSEForecastingCacheServiceError extends Error {
  readonly reason: RSEUnavailableReason;

  constructor(message: string, reason: RSEUnavailableReason) {
    super(message);
    this.name = "RSEForecastingCacheServiceError";
    this.reason = reason;
    Object.setPrototypeOf(this, RSEForecastingCacheServiceError.prototype);
  }
}

export interface RSECacheMatrixResolution extends RSECacheAvailability {
  cacheVersion: string;
  entries: RSEForecastingCacheEntry[];
}

export function createRSEForecastingCacheService(
  api: RSECacheApiClient = rseCacheApi,
) {
  return {
    getPublishedVersion(): Promise<RSEPublishedCacheVersion> {
      return api.getPublishedVersion();
    },

    async resolveCacheMatrix(
      request: RSECacheMatrixRequest,
    ): Promise<RSECacheMatrixResolution> {
      const cacheVersion =
        request.cacheVersion ?? (await api.getPublishedVersion()).cacheVersion;
      const entries = await api.listEntries({ ...request, cacheVersion });
      const availability = buildRSECacheAvailability({
        archetypes: request.archetypes,
        packageIds: request.packageIds,
        cacheVersion,
        entries,
      });

      return {
        cacheVersion,
        entries,
        available: availability.available,
        missing: availability.missing,
      };
    },

    /** Distinct archetypes with at least one published cache entry, so the
     *  selection UI can flag archetypes that cannot produce results yet. */
    async listCachedArchetypes(): Promise<RSEArchetypeRef[]> {
      return api.listCachedArchetypeRefs();
    },

    normalizeEntry(
      entry: RSEForecastingCacheEntry,
      target: RSENormalizationTarget,
    ): RSESimulationResult {
      return normalizeEntry(entry, target);
    },
  };
}

export const rseForecastingCacheService = createRSEForecastingCacheService();

/**
 * Turn a cached whole-building entry into a per-row simulation result.
 *
 * Cache payloads always describe the whole reference building, so rows that
 * model a single dwelling (Apartments) take their share of every
 * absolute figure by floor area — the same share-of-the-bill scaling HRA
 * applies. Percentages are ratios, so they are unchanged by construction and
 * stay on the cached whole-building basis.
 */
export function normalizeEntry(
  entry: RSEForecastingCacheEntry,
  target: RSENormalizationTarget,
): RSESimulationResult {
  const { simulated } = target;

  assertPositiveFinite(
    simulatedFloorArea(simulated),
    "Archetype floor area must be available to scale cached results.",
    RSE_UNAVAILABLE_REASONS.invalidFloorArea,
  );
  assertNonNegativeFinite(
    entry.baseline.annualEnergyKwh,
    "Baseline annual energy must be a non-negative finite number.",
  );
  assertNonNegativeFinite(
    entry.renovated.annualEnergyKwh,
    "Renovated annual energy must be a non-negative finite number.",
  );
  assertNonNegativeFinite(
    entry.baseline.co2.annualEmissionsTonCo2eq,
    "Baseline annual CO2 emissions must be a non-negative finite number.",
  );
  assertNonNegativeFinite(
    entry.renovated.co2.annualEmissionsTonCo2eq,
    "Renovated annual CO2 emissions must be a non-negative finite number.",
  );

  const baselineSystemEnergyKwh = extractSystemEnergyKwh(
    entry.baseline.primaryEnergyUni11300Summary,
  );
  const renovatedSystemEnergyKwh = extractSystemEnergyKwh(
    entry.renovated.primaryEnergyUni11300Summary,
  );
  const areaScaleFactor = energyScaleFactor(simulated);
  const systemEnergySavingsKwh =
    baselineSystemEnergyKwh !== undefined &&
    renovatedSystemEnergyKwh !== undefined
      ? baselineSystemEnergyKwh - renovatedSystemEnergyKwh
      : undefined;
  const annualPrimaryEnergySavingsKwh =
    entry.baseline.annualEnergyKwh - entry.renovated.annualEnergyKwh;
  const annualCo2ReductionTon =
    entry.baseline.co2.annualEmissionsTonCo2eq -
    entry.renovated.co2.annualEmissionsTonCo2eq;

  if (
    isSystemOnlyPackage(entry.key.packageId) &&
    systemEnergySavingsKwh !== undefined &&
    Math.abs(systemEnergySavingsKwh) < ENERGY_DELTA_EPSILON_KWH
  ) {
    throw new RSEForecastingCacheServiceError(
      "System-only cache entry has identical baseline and renovated energy values.",
      RSE_UNAVAILABLE_REASONS.invalidCacheEntry,
    );
  }

  return {
    key: entry.key,
    archetype: entry.key.archetype,
    packageId: entry.key.packageId,
    cacheVersion: entry.key.cacheVersion,
    baselineAnnualEnergyKwh: entry.baseline.annualEnergyKwh * areaScaleFactor,
    renovatedAnnualEnergyKwh: entry.renovated.annualEnergyKwh * areaScaleFactor,
    annualEnergySavingsKwh: annualPrimaryEnergySavingsKwh * areaScaleFactor,
    annualEnergySavingsPercentage: percentageSavings(
      entry.baseline.annualEnergyKwh,
      annualPrimaryEnergySavingsKwh,
    ),
    carrierSourceBreakdown: {
      baseline: extractCarrierSourceBreakdown(
        entry.baseline.co2.sourceBreakdownKwh,
        areaScaleFactor,
      ),
      renovated: extractCarrierSourceBreakdown(
        entry.renovated.co2.sourceBreakdownKwh,
        areaScaleFactor,
      ),
    },
    baselineAnnualEmissionsTonCo2eq:
      entry.baseline.co2.annualEmissionsTonCo2eq * areaScaleFactor,
    renovatedAnnualEmissionsTonCo2eq:
      entry.renovated.co2.annualEmissionsTonCo2eq * areaScaleFactor,
    annualCo2ReductionTon: annualCo2ReductionTon * areaScaleFactor,
    annualCo2ReductionPercentage: percentageSavings(
      entry.baseline.co2.annualEmissionsTonCo2eq,
      annualCo2ReductionTon,
    ),
    generatedAt: entry.generatedAt,
    provenance: entry.provenance,
  };
}

function percentageSavings(baseline: number, savings: number): number {
  return baseline > 0 ? (savings / baseline) * 100 : 0;
}

function extractSystemEnergyKwh(
  summary: Record<string, unknown>,
): number | undefined {
  if (typeof summary.EP_total_kWh !== "number") return undefined;
  const carriers = splitCarriers({ summary } as UNI11300Results);
  return carriers && carriers.naturalGasKwh + carriers.gridElectricityKwh;
}

function isSystemOnlyPackage(
  packageId: RSEForecastingCacheEntry["key"]["packageId"],
): boolean {
  const measureIds = RSE_MVP_PACKAGE_MEASURE_IDS[packageId];

  return (
    measureIds?.length === 1 &&
    measureIds[0] !== PV_MEASURE_ID &&
    MEASURE_TO_ELEMENT[measureIds[0]] === undefined
  );
}

function assertPositiveFinite(
  value: number,
  message: string,
  reason: RSEUnavailableReason,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RSEForecastingCacheServiceError(message, reason);
  }
}

function assertNonNegativeFinite(value: number, message: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RSEForecastingCacheServiceError(
      message,
      RSE_UNAVAILABLE_REASONS.invalidCacheEntry,
    );
  }
}
