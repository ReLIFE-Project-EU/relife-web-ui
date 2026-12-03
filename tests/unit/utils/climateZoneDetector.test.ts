import { describe, expect, it } from "vitest";
import { detectClimateZone } from "../../../src/utils/geo/climateZoneDetector";

// Bay of Biscay, about 35 km off the Basque coast: outside every zone.
const OFFSHORE = { lat: 43.6, lng: -2.9 };

describe("detectClimateZone", () => {
  it("returns the zone containing the point", async () => {
    await expect(
      detectClimateZone({ lat: 43.26, lng: -2.93 }),
    ).resolves.toEqual({ zone: "mild-winter" });
  });

  // Keeps a catalogue point that drifts offshore on its country's climate.
  it("takes the country's nearest zone for a point outside every zone", async () => {
    const match = await detectClimateZone(OFFSHORE, "ES");

    expect(match?.zone).toBe("mild-winter");
    expect(match?.distanceKm).toBeGreaterThan(0);
  });

  it("returns no zone for a point outside every zone without a country", async () => {
    await expect(detectClimateZone(OFFSHORE)).resolves.toBeNull();
  });
});
