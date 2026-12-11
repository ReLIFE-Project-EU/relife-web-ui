import { describe, expect, it } from "vitest";
import { renovationOptions } from "../../../src/components/building-selector/previousRenovation";
import type { ArchetypeDetails } from "../../../src/types/archetype";

interface PartUValues {
  wall: number;
  roof: number;
  floor: number;
  window: number;
}

function archetype(period: string, u: PartUValues, name = "IT_SFH") {
  return {
    name: `${name}_${period}`,
    country: "Italy",
    category: "Single Family House",
    thermalProperties: {
      wallUValue: u.wall,
      roofUValue: u.roof,
      floorUValue: u.floor,
      windowUValue: u.window,
    },
  } as ArchetypeDetails;
}

const selected = archetype("1970-1979", {
  wall: 1.2,
  roof: 1.0,
  floor: 0.9,
  window: 2.8,
});

describe("renovationOptions", () => {
  // Guards the U-values a renovation period sends to the simulation as the baseline.
  it("offers each later period at the median U-value of its archetypes", () => {
    const options = renovationOptions(selected, [
      archetype("2000-2010", { wall: 0.4, roof: 0.3, floor: 0.5, window: 1.8 }),
      archetype(
        "2000-2010",
        { wall: 0.5, roof: 0.3, floor: 0.5, window: 1.8 },
        "IT_SFH_B",
      ),
      archetype(
        "2000-2010",
        { wall: 0.9, roof: 0.3, floor: 0.5, window: 1.8 },
        "IT_SFH_C",
      ),
      archetype("1980-1989", { wall: 0.8, roof: 0.6, floor: 0.7, window: 2.4 }),
      archetype(
        "1980-1989",
        { wall: 0.6, roof: 0.6, floor: 0.7, window: 2.4 },
        "IT_SFH_B",
      ),
    ]);

    expect(options.wall).toEqual([
      { period: "1980-1989", uValue: 0.7 },
      { period: "2000-2010", uValue: 0.5 },
    ]);
  });

  it("leaves out earlier periods and later periods that do not improve the part", () => {
    const options = renovationOptions(selected, [
      archetype("1946-1969", { wall: 0.5, roof: 0.5, floor: 0.5, window: 1.5 }),
      archetype("1980-1989", { wall: 1.4, roof: 0.6, floor: 0.9, window: 3.1 }),
    ]);

    expect(options.wall).toEqual([]);
    expect(options.floor).toEqual([]);
    expect(options.window).toEqual([]);
    expect(options.roof).toEqual([{ period: "1980-1989", uValue: 0.6 }]);
  });
});
