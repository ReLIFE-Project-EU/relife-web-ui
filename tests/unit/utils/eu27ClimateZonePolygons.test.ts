import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { Position } from "geojson";
import { describe, expect, it } from "vitest";
import {
  EU27_CLIMATE_ZONE_POLYGONS,
  EU27_CLIMATE_ZONE_REPRESENTATIVE_CITIES,
} from "../../../src/utils/geo/eu27ClimateZonePolygons";
import { detectEuropeanCountryCode } from "../../../src/utils/geo/europeanCountryDetector";
import {
  EU27_COUNTRY_POLYGONS,
  type EuropeanCountryGeometry,
} from "../../../src/utils/geo/eu27CountryPolygons";

function polygons(geometry: EuropeanCountryGeometry) {
  return geometry.type === "Polygon"
    ? [geometry.coordinates]
    : geometry.coordinates;
}

function ringArea(ring: Position[]) {
  let twiceArea = 0;
  for (let i = 1; i < ring.length; i++) {
    const [x0, y0] = ring[i - 1];
    const [x1, y1] = ring[i];
    twiceArea += x0 * y1 - x1 * y0;
  }
  return Math.abs(twiceArea) / 2;
}

function footprintArea(geometry: EuropeanCountryGeometry) {
  return polygons(geometry).reduce(
    (total, [shell, ...holes]) =>
      total + ringArea(shell) - holes.reduce((sum, h) => sum + ringArea(h), 0),
    0,
  );
}

describe("EU-27 climate zones", () => {
  it("provides a stand-in for every mapped country and zone", () => {
    for (const { properties } of EU27_CLIMATE_ZONE_POLYGONS) {
      expect(
        EU27_CLIMATE_ZONE_REPRESENTATIVE_CITIES[properties.iso2],
        properties.iso2,
      ).toHaveProperty(properties.zone);
    }
  });

  it("preserves each country's area, islands and holes", () => {
    for (const country of EU27_COUNTRY_POLYGONS) {
      const { iso2 } = country.properties;
      const zones = EU27_CLIMATE_ZONE_POLYGONS.filter(
        (zone) => zone.properties.iso2 === iso2,
      );
      expect(new Set(zones.map((zone) => zone.properties.zone)).size).toBe(
        zones.length,
      );
      const area = zones.reduce(
        (sum, zone) => sum + footprintArea(zone.geometry),
        0,
      );
      expect(area, iso2).toBeCloseTo(footprintArea(country.geometry), 8);
      for (const polygon of polygons(country.geometry)) {
        for (const ring of polygon) {
          expect(
            zones.some((zone) => booleanPointInPolygon(ring[0], zone)),
            iso2,
          ).toBe(true);
        }
      }
    }
  });

  it("finds exactly one zone at land samples and none outside the outline", () => {
    for (const country of EU27_COUNTRY_POLYGONS) {
      const { iso2 } = country.properties;
      const zones = EU27_CLIMATE_ZONE_POLYGONS.filter(
        (zone) => zone.properties.iso2 === iso2,
      );
      const [west, south, east, north] = country.bbox;
      // Offset the samples from the climate grid so shared edges are tested separately.
      for (let lat = south + 0.0137; lat < north; lat += 0.3) {
        for (let lng = west + 0.0173; lng < east; lng += 0.3) {
          const point = [lng, lat];
          const hits = zones.filter((zone) =>
            booleanPointInPolygon(point, zone),
          );
          expect(hits.length, `${iso2} at ${lng}, ${lat}`).toBe(
            booleanPointInPolygon(point, country) ? 1 : 0,
          );
        }
      }
    }
  });

  it("shares the edge of the cooler Troodos zone with the surrounding zone", () => {
    const zones = EU27_CLIMATE_ZONE_POLYGONS.filter(
      (zone) => zone.properties.iso2 === "CY",
    );
    const upland = zones.find(
      (zone) => zone.properties.zone === "warm-dry-summer",
    )!;
    const edge = polygons(upland.geometry)[0][0][0];
    expect(
      zones
        .filter((zone) => booleanPointInPolygon(edge, zone))
        .map((zone) => zone.properties.zone),
    ).toEqual(["hot-dry-summer", "warm-dry-summer"]);
    expect(
      zones.some((zone) =>
        booleanPointInPolygon(edge, zone, { ignoreBoundary: true }),
      ),
    ).toBe(false);
  });

  it.each([
    ...Object.entries(EU27_CLIMATE_ZONE_REPRESENTATIVE_CITIES).flatMap(
      ([iso2, cities]) =>
        Object.entries(cities).map(
          ([zone, { name, lng, lat }]) =>
            [
              `${name} (${iso2} ${zone} stand-in)`,
              lng,
              lat,
              iso2,
              zone,
            ] as const,
        ),
    ),
    ["Dublin", -6.2603, 53.3498, "IE", "mild-winter"],
    ["Almería", -2.46, 36.84, "ES", "dry"],
    ["Elvas", -7.16, 38.88, "PT", "hot-dry-summer"],
    ["Badajoz", -6.97, 38.88, "ES", "hot-dry-summer"],
    ["Gozo", 14.239, 36.045, "MT", "hot-dry-summer"],
    ["Faial, Azores", -28.63, 38.55, "PT", "mild-winter"],
    ["Funchal, Madeira", -16.91, 32.66, "PT", "warm-dry-summer"],
    ["Gran Canaria", -15.53, 27.92, "ES", "dry"],
    ["Troodos, Cyprus", 32.89, 34.923, "CY", "warm-dry-summer"],
    ["Graz", 15.44, 47.07, "AT", "cold-winter"],
    ["Grossglockner", 12.6939, 47.0745, "AT", "long-winter"],
    ["Sodankylä", 26.59, 67.42, "FI", "long-winter"],
  ] as const)("assigns a single zone at %s", (_place, lng, lat, iso2, zone) => {
    expect(detectEuropeanCountryCode({ lat, lng })).toBe(iso2);
    const matches = EU27_CLIMATE_ZONE_POLYGONS.filter((feature) =>
      booleanPointInPolygon([lng, lat], feature, { ignoreBoundary: true }),
    );
    expect(matches.map((f) => [f.properties.iso2, f.properties.zone])).toEqual([
      [iso2, zone],
    ]);
  });

  it.each([
    ["Italy's San Marino hole", 12.46, 43.94],
    ["Atlantic Ocean", -25, 35],
    ["Zürich", 8.5417, 47.3769],
    ["French Guiana", -52.34, 4.92],
  ] as const)("excludes %s", (_place, lng, lat) => {
    expect(
      EU27_CLIMATE_ZONE_POLYGONS.some((zone) =>
        booleanPointInPolygon([lng, lat], zone),
      ),
    ).toBe(false);
  });
});
