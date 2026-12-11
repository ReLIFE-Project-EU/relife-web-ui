import { ARCHETYPE_CATEGORIES } from "../../constants/archetypeCategories";
import type { ArchetypeInfo } from "../../types/forecasting";
import { compareConstructionPeriods } from "../../utils/apiMappings";
import { getArchetypePeriod, getDisplayCountry } from "./buildingSelectorUtils";

/** The three answers that identify an archetype; they can be given in any order. */
export interface ArchetypeChoice {
  country: string | null;
  category: string | null;
  period: string | null;
}

export interface ArchetypeChoiceOptions {
  countries: string[];
  /** Categories the chosen country offers. */
  categories: string[];
  /** Periods the chosen country and category offer. */
  periods: string[];
  /** Archetypes that fit all three answers; empty while one is missing. */
  matches: ArchetypeInfo[];
}

export const EMPTY_ARCHETYPE_CHOICE: ArchetypeChoice = {
  country: null,
  category: null,
  period: null,
};

const CATEGORY_ORDER: readonly string[] = ARCHETYPE_CATEGORIES.map(
  (category) => category.backendLabel,
);

function categoryRank(category: string): number {
  const rank = CATEGORY_ORDER.indexOf(category);
  return rank === -1 ? CATEGORY_ORDER.length : rank;
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

export function deriveArchetypeChoices(
  archetypes: ArchetypeInfo[],
  choice: ArchetypeChoice,
): ArchetypeChoiceOptions {
  const inCountry = choice.country
    ? archetypes.filter(
        (archetype) => getDisplayCountry(archetype.country) === choice.country,
      )
    : archetypes;
  const inCategory = choice.category
    ? inCountry.filter((archetype) => archetype.category === choice.category)
    : inCountry;

  return {
    countries: unique(
      archetypes.map((archetype) => getDisplayCountry(archetype.country)),
    ).sort((left, right) => left.localeCompare(right)),
    categories: unique(inCountry.map((archetype) => archetype.category)).sort(
      (left, right) =>
        categoryRank(left) - categoryRank(right) || left.localeCompare(right),
    ),
    periods: unique(inCategory.map(getArchetypePeriod)).sort(
      compareConstructionPeriods,
    ),
    matches:
      choice.country && choice.category && choice.period
        ? inCategory.filter(
            (archetype) => getArchetypePeriod(archetype) === choice.period,
          )
        : [],
  };
}

/** Applies one answer and drops the later answers the catalogue no longer offers. */
export function applyArchetypeChoice(
  archetypes: ArchetypeInfo[],
  current: ArchetypeChoice,
  patch: Partial<ArchetypeChoice>,
): ArchetypeChoice {
  const next = { ...current, ...patch };

  if (
    next.category &&
    !deriveArchetypeChoices(archetypes, next).categories.includes(next.category)
  ) {
    next.category = null;
  }
  if (
    next.period &&
    !deriveArchetypeChoices(archetypes, next).periods.includes(next.period)
  ) {
    next.period = null;
  }

  return next;
}
