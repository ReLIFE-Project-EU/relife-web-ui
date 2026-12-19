/**
 * HRA health and carbon formatting and re-exports from shared utils.
 */
import { computeLifetimeCarbonKgCo2e } from "../../../services/carrierSavingsService";
import { formatDecimal, formatFixed } from "../../../utils/formatters";
import type { RenovationScenario } from "../context/types";

export * from "../../../utils/formatters";

const DAYS_PER_DALY = 365;
const ABSOLUTE_DECIMALS = 2;
const KG_PER_TONNE = 1000;

export function formatCarbonTonnes(kg: number | undefined): string {
  return kg === undefined ? "—" : formatDecimal(kg / KG_PER_TONNE);
}

export function formatLifetimeCarbon(
  scenario: RenovationScenario | undefined,
  projectLifetimeYears: number,
): string {
  return formatCarbonTonnes(
    computeLifetimeCarbonKgCo2e({
      // Doing nothing installs no materials.
      embodiedCarbonKgCo2e:
        scenario?.id === "current" ? 0 : scenario?.embodiedCarbonKgCo2e,
      annualOperationalEmissionsTonCo2e: scenario?.annualEmissionsTonCo2e,
      projectLifetimeYears,
    }),
  );
}

export function toHealthyLifeDays(
  daly: number | undefined,
): number | undefined {
  return daly === undefined ? undefined : daly * DAYS_PER_DALY;
}

function formatDays(value: number | undefined, suffix: string): string {
  if (value === undefined) return "Unavailable";
  if (value === 0) return `0.00 ${suffix}`;
  if (Math.abs(value) < 0.005) return `<0.01 ${suffix}`;
  return `≈${formatFixed(value, ABSOLUTE_DECIMALS)} ${suffix}`;
}

export function formatHealthyLifeDays(value: number | undefined): string {
  return formatDays(value, "days lost");
}

/** Days saved versus today; a negative figure reads as more days lost. */
export function formatHealthyLifeDaysSaved(value: number | undefined): string {
  if (value !== undefined && value < 0) {
    return formatDays(-value, "more days lost");
  }
  return formatDays(value, "days saved");
}
