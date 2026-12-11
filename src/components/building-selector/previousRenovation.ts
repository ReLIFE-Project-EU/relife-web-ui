import type { ArchetypeDetails } from "../../types/archetype";
import type { ArchetypeInfo } from "../../types/forecasting";
import { compareConstructionPeriods } from "../../utils/apiMappings";
import {
  U_VALUE_LIMITS,
  type EnvelopeElement,
} from "../../utils/archetypeModifier";
import { extractArchetypePeriod } from "../../utils/archetypePeriod";
import { MIN_DRAFT_CHANGE } from "./selectorConfig";
import type { BuildingSelectorDraft } from "./types";

export interface RenovationPart {
  element: EnvelopeElement;
  label: string;
  uValueField: "wallUValue" | "roofUValue" | "floorUValue" | "windowUValue";
  periodField:
    | "wallRenovation"
    | "roofRenovation"
    | "floorRenovation"
    | "windowRenovation";
}

export const RENOVATION_PARTS: readonly RenovationPart[] = [
  {
    element: "wall",
    label: "Walls",
    uValueField: "wallUValue",
    periodField: "wallRenovation",
  },
  {
    element: "roof",
    label: "Roof",
    uValueField: "roofUValue",
    periodField: "roofRenovation",
  },
  {
    element: "floor",
    label: "Ground floor",
    uValueField: "floorUValue",
    periodField: "floorRenovation",
  },
  {
    element: "window",
    label: "Windows",
    uValueField: "windowUValue",
    periodField: "windowRenovation",
  },
];

export interface RenovationOption {
  period: string;
  /** W/m²K the part takes when renovated in that period. */
  uValue: number;
}

export type RenovationOptions = Record<EnvelopeElement, RenovationOption[]>;

function isLaterPeriod(
  archetype: Pick<ArchetypeInfo, "name">,
  selected: Pick<ArchetypeInfo, "name">,
): boolean {
  const period = extractArchetypePeriod(archetype.name);
  return (
    period !== null &&
    compareConstructionPeriods(period, extractArchetypePeriod(selected.name)) >
      0
  );
}

/** Archetypes of the same country and type built in a later period. */
export function laterPeriodArchetypes(
  archetypes: ArchetypeInfo[],
  selected: ArchetypeInfo,
): ArchetypeInfo[] {
  return archetypes.filter(
    (archetype) =>
      archetype.country === selected.country &&
      archetype.category === selected.category &&
      isLaterPeriod(archetype, selected),
  );
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Later periods whose median U-value improves on the selected archetype's, per part. */
export function renovationOptions(
  selected: ArchetypeDetails,
  candidates: ArchetypeDetails[],
): RenovationOptions {
  const byPeriod = new Map<string, ArchetypeDetails[]>();
  for (const candidate of candidates) {
    if (!isLaterPeriod(candidate, selected)) continue;
    const period = extractArchetypePeriod(candidate.name)!;
    byPeriod.set(period, [...(byPeriod.get(period) ?? []), candidate]);
  }
  const periods = [...byPeriod.keys()].sort(compareConstructionPeriods);

  const options = {} as RenovationOptions;
  for (const { element, uValueField } of RENOVATION_PARTS) {
    const ownUValue = selected.thermalProperties[uValueField];
    options[element] = periods.flatMap((period) => {
      const uValue = median(
        byPeriod
          .get(period)!
          .map((candidate) => candidate.thermalProperties[uValueField]),
      );
      const improves = ownUValue - uValue >= MIN_DRAFT_CHANGE;
      return improves && uValue >= U_VALUE_LIMITS.min
        ? [{ period, uValue }]
        : [];
    });
  }
  return options;
}

/** A typed U-value replaces the renovation period that filled it. */
export function clearRenovationOfTypedValues(
  patch: Partial<BuildingSelectorDraft>,
): Partial<BuildingSelectorDraft> {
  const cleared: Partial<BuildingSelectorDraft> = {};
  for (const part of RENOVATION_PARTS) {
    if (part.uValueField in patch) cleared[part.periodField] = null;
  }
  return cleared;
}
