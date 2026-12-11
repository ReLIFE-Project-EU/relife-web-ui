import { describe, expect, test } from "vitest";
import {
  applyArchetypeChoice,
  deriveArchetypeChoices,
} from "../../../src/components/building-selector/archetypeChoices";
import type { ArchetypeInfo } from "../../../src/types/forecasting";

const SFH = "Single Family House";
const AB = "Apartment buildings";

function archetype(
  country: string,
  category: string,
  name: string,
): ArchetypeInfo {
  return { country, category, name };
}

// Italy has no pre-1945 apartment block and France has no apartment blocks.
const catalogue = [
  archetype("Italy", AB, "IT_AB_1970-1979"),
  archetype("Italy", SFH, "IT_SFH_1970-1979"),
  archetype("Italy", SFH, "IT_SFH_0-1945"),
  archetype("France", SFH, "FR_SFH_2011-now"),
];

describe("deriveArchetypeChoices", () => {
  test("offers only what the earlier answers allow and matches one archetype", () => {
    expect(
      deriveArchetypeChoices(catalogue, {
        country: null,
        category: null,
        period: null,
      }),
    ).toEqual({
      countries: ["France", "Italy"],
      categories: [SFH, AB],
      periods: ["pre-1945", "1970-1979", "2011-present"],
      matches: [],
    });

    expect(
      deriveArchetypeChoices(catalogue, {
        country: "France",
        category: null,
        period: null,
      }).categories,
    ).toEqual([SFH]);

    const italianHouse = deriveArchetypeChoices(catalogue, {
      country: "Italy",
      category: SFH,
      period: "pre-1945",
    });
    expect(italianHouse.categories).toEqual([SFH, AB]);
    expect(italianHouse.periods).toEqual(["pre-1945", "1970-1979"]);
    expect(italianHouse.matches.map((item) => item.name)).toEqual([
      "IT_SFH_0-1945",
    ]);

    expect(
      deriveArchetypeChoices(catalogue, {
        country: "Italy",
        category: AB,
        period: null,
      }).periods,
    ).toEqual(["1970-1979"]);
  });

  test("returns every archetype that shares one country, type and period", () => {
    const variant = archetype("Italy", SFH, "IT_SFH_B_1970-1979");

    expect(
      deriveArchetypeChoices([...catalogue, variant], {
        country: "Italy",
        category: SFH,
        period: "1970-1979",
      }).matches.map((item) => item.name),
    ).toEqual(["IT_SFH_1970-1979", "IT_SFH_B_1970-1979"]);
  });
});

describe("applyArchetypeChoice", () => {
  const italianHouse = {
    country: "Italy",
    category: SFH,
    period: "1970-1979",
  };

  test("keeps later answers the new country still offers and drops the rest", () => {
    expect(
      applyArchetypeChoice(catalogue, italianHouse, { country: "France" }),
    ).toEqual({ country: "France", category: SFH, period: null });

    expect(
      applyArchetypeChoice(catalogue, italianHouse, { category: AB }),
    ).toEqual({ country: "Italy", category: AB, period: "1970-1979" });

    expect(
      applyArchetypeChoice(
        catalogue,
        { country: null, category: null, period: "pre-1945" },
        { category: AB },
      ),
    ).toEqual({ country: null, category: AB, period: null });
  });
});
