import { describe, expect, test } from "vitest";
import {
  buildGeneratedBuildingName,
  getArchetypePeriod,
} from "../../../src/components/building-selector/buildingSelectorUtils";
import type { ArchetypeDetails } from "../../../src/types/archetype";
import type { BuildingSelectorSelection } from "../../../src/components/building-selector";

function createDetails(
  overrides: Partial<ArchetypeDetails> = {},
): ArchetypeDetails {
  return {
    category: "Single Family House",
    country: "France",
    name: "FR_SFH_1980_1989",
    floorArea: 120,
    numberOfFloors: 2,
    floorHeight: 2.8,
    totalWindowArea: 18,
    thermalProperties: {
      wallUValue: 1.2,
      roofUValue: 0.8,
      windowUValue: 2.2,
      floorUValue: 0.8,
    },
    setpoints: {
      heatingSetpoint: 20,
      heatingSetback: 17,
      coolingSetpoint: 26,
      coolingSetback: 30,
    },
    location: {
      lat: 48.8566,
      lng: 2.3522,
    },
    bui: {} as ArchetypeDetails["bui"],
    system: {} as ArchetypeDetails["system"],
    ...overrides,
  };
}

describe("home assistant frontend risk guards", () => {
  test("getArchetypePeriod parses pre-1945 archetypes for UI messaging", () => {
    expect(getArchetypePeriod({ name: "FR_SFH_0_1945" })).toBe("pre-1945");
  });

  test("buildGeneratedBuildingName creates a usable default PRA row name", () => {
    const selection = {
      coords: { lat: 48.8566, lng: 2.3522 },
      country: "France",
      category: "Single Family House",
      constructionPeriod: "1980-1989",
      archetype: {
        category: "Single Family House",
        country: "France",
        name: "FR_SFH_1980_1989",
      },
      details: createDetails(),
      floorArea: 120,
      numberOfFloors: 2,
      floorHeight: 2.8,
    } satisfies BuildingSelectorSelection;

    expect(buildGeneratedBuildingName(selection)).toBe(
      "Reference building - France - Single Family House - 1980-1989",
    );
  });
});
