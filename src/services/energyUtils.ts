/**
 * Shared energy constants and helper functions.
 *
 * Used by both EnergyService (baseline estimation) and RenovationService
 * (post-renovation simulation) to ensure consistent energy-intensity basis,
 * HVAC energy aggregation, and energy pricing assumptions.
 */

import type {
  HourlyBuildingRecord,
  HourlyBuildingColumnar,
} from "../types/forecasting";
import type { EpcEnergyBasis } from "../types/energy";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Default floor area if not provided (m²).
 */
export const DEFAULT_FLOOR_AREA = 100;

// ─────────────────────────────────────────────────────────────────────────────
// Helper Functions
// ─────────────────────────────────────────────────────────────────────────────

/** Annual energy per m² of floor area; undefined when either input is missing. */
export function energyPerSquareMetre(
  annualEnergy: number | undefined,
  floorArea: number | undefined,
): number | undefined {
  if (annualEnergy === undefined || floorArea === undefined || floorArea <= 0) {
    return undefined;
  }
  return annualEnergy / floorArea;
}

export interface EpcRatingIntensity {
  /** Energy intensity in kWh/m²/year on the EPC rating basis. */
  intensity: number;
  /** Which energy quantity the intensity was derived from. */
  basis: EpcEnergyBasis;
}

/**
 * Resolve the energy intensity (kWh/m²/year) the Financial ARV model rates a
 * national EPC class from.
 *
 * EU/Italian EPC is defined on non-renewable primary energy, which thermal
 * demand (ideal HVAC needs) does not capture — net thermal demand is invariant
 * to the heating system, so rating on it makes system retrofits look pointless.
 * Prefer primary energy, fall back to delivered, and only use thermal demand
 * when neither is available (flagged via `basis`).
 *
 * All `source` values are absolute kWh/year already scaled to the user's floor
 * area; `floorArea` is the same denominator used elsewhere in the pipeline.
 */
export function resolveEpcRatingIntensity(
  source: {
    primaryEnergy?: number;
    deliveredTotal?: number;
    annualEnergyNeeds: number;
  },
  floorArea: number,
): EpcRatingIntensity {
  const area = floorArea > 0 ? floorArea : DEFAULT_FLOOR_AREA;

  if (
    source.primaryEnergy !== undefined &&
    Number.isFinite(source.primaryEnergy)
  ) {
    return { intensity: source.primaryEnergy / area, basis: "primary" };
  }

  if (
    source.deliveredTotal !== undefined &&
    Number.isFinite(source.deliveredTotal)
  ) {
    return { intensity: source.deliveredTotal / area, basis: "delivered" };
  }

  return {
    intensity: source.annualEnergyNeeds / area,
    basis: "thermal-demand",
  };
}

/**
 * Transform hourly building data from columnar format to row format.
 *
 * The ECM API returns data in columnar format (object with arrays):
 *   { Q_H: [1,2,3], Q_C: [4,5,6], Q_HC: [5,7,9] }
 *
 * This function transforms it to row format (array of objects):
 *   [ {Q_H:1, Q_C:4, Q_HC:5}, {Q_H:2, Q_C:5, Q_HC:7}, ... ]
 *
 * Used by RenovationService to process ECM simulation results.
 */
export function transformColumnarToRowFormat(
  columnarData: HourlyBuildingColumnar,
): HourlyBuildingRecord[] {
  // Find the length of arrays (should be 8760 for a full year)
  const keys = Object.keys(columnarData);
  if (keys.length === 0) {
    return [];
  }

  // Get array length from first key
  const firstArray = columnarData[keys[0]];
  if (!Array.isArray(firstArray)) {
    throw new Error(
      `Invalid columnar data: ${keys[0]} is not an array. Type: ${typeof firstArray}`,
    );
  }

  const numHours = firstArray.length;

  // Transform each hour into a record
  const records: HourlyBuildingRecord[] = [];
  for (let i = 0; i < numHours; i++) {
    const record: HourlyBuildingRecord = {
      timestamp: "", // ECM responses don't include timestamps
    };

    // Extract value at index i from each array
    for (const key of keys) {
      const array = columnarData[key];
      if (Array.isArray(array) && i < array.length) {
        record[key] = array[i];
      }
    }

    records.push(record);
  }

  return records;
}

const DEFAULT_DALY_ASSESSMENT_DAYS = 365;
const HOURS_PER_DAY = 24;

/**
 * Convert the final assessment year of hourly operative temperatures to daily
 * means for the Forecasting DALY calculator. ISO 52016 may prepend warm-up
 * hours, so only the final assessment period is used.
 */
export function computeDailyMeanOperativeTemperatures(
  columnarData: HourlyBuildingColumnar,
  assessmentDays = DEFAULT_DALY_ASSESSMENT_DAYS,
): number[] {
  const hourlyTemperatures = columnarData.T_op;
  const requiredHours = assessmentDays * HOURS_PER_DAY;

  if (!Number.isInteger(assessmentDays) || assessmentDays <= 0) {
    throw new Error("DALY assessment days must be a positive integer");
  }

  if (!Array.isArray(hourlyTemperatures)) {
    throw new Error("ECM simulation did not return operative temperatures");
  }

  if (hourlyTemperatures.length < requiredHours) {
    throw new Error(
      `DALY calculation requires ${requiredHours} hourly temperatures; received ${hourlyTemperatures.length}`,
    );
  }

  const assessmentTemperatures = hourlyTemperatures.slice(-requiredHours);
  const dailyMeans: number[] = [];

  for (let offset = 0; offset < requiredHours; offset += HOURS_PER_DAY) {
    let dailyTotal = 0;
    for (let hour = offset; hour < offset + HOURS_PER_DAY; hour += 1) {
      const temperature = assessmentTemperatures[hour];
      if (!Number.isFinite(temperature)) {
        throw new Error(
          "ECM simulation returned an invalid operative temperature",
        );
      }
      dailyTotal += temperature;
    }
    dailyMeans.push(dailyTotal / HOURS_PER_DAY);
  }

  return dailyMeans;
}

/**
 * Sum annual HVAC energy from hourly building data.
 *
 * The Forecasting API returns hourly records in Wh with different sign conventions
 * depending on the endpoint:
 *
 * - `/simulate` endpoint (row format): May include Q_H, Q_C, Q_HC as separate positive values
 * - `/ecm_application` endpoint (columnar format): Uses Q_HC with sign convention:
 *   - Positive Q_HC = heating demand
 *   - Negative Q_HC = cooling demand
 *
 * This function handles both cases by checking if Q_H/Q_C are available.
 * If not, it extracts heating/cooling from Q_HC using the sign convention.
 */
export function calculateAnnualTotals(hourlyData: HourlyBuildingRecord[]): {
  Q_H_total: number;
  Q_C_total: number;
  Q_HC_total: number;
} {
  const WH_TO_KWH = 1000;

  const totalsInWh = hourlyData.reduce(
    (acc, record) => {
      // Check if Q_H and Q_C are provided separately
      const hasQH = record.Q_H !== undefined && record.Q_H !== null;
      const hasQC = record.Q_C !== undefined && record.Q_C !== null;

      let heating = 0;
      let cooling = 0;

      if (hasQH && hasQC) {
        // Case 1: Separate Q_H and Q_C fields (e.g., /simulate endpoint)
        heating = record.Q_H ?? 0;
        cooling = record.Q_C ?? 0;
      } else {
        // Case 2: Q_HC with sign convention (e.g., /ecm_application endpoint)
        // - Positive Q_HC = heating demand
        // - Negative Q_HC = cooling demand
        const qHC = record.Q_HC ?? 0;
        if (qHC > 0) {
          heating = qHC;
        } else if (qHC < 0) {
          cooling = Math.abs(qHC);
        }
      }

      return {
        Q_H_total: acc.Q_H_total + heating,
        Q_C_total: acc.Q_C_total + cooling,
        Q_HC_total: acc.Q_HC_total + heating + cooling,
      };
    },
    { Q_H_total: 0, Q_C_total: 0, Q_HC_total: 0 },
  );

  return {
    Q_H_total: totalsInWh.Q_H_total / WH_TO_KWH,
    Q_C_total: totalsInWh.Q_C_total / WH_TO_KWH,
    Q_HC_total: totalsInWh.Q_HC_total / WH_TO_KWH,
  };
}
