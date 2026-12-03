import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import type { Position } from "geojson";
import type { climateZoneLabels } from "../../constants/relifeConcepts";
import type { EuropeanClimateZonePolygonFeature } from "./eu27ClimateZonePolygons";
import type { Coordinates } from "./europeanCountryDetector";

export type ClimateZone = keyof typeof climateZoneLabels;

export interface ClimateZoneMatch {
  zone: ClimateZone;
  /** Present when no zone contains the point and the country's nearest one was taken. */
  distanceKm?: number;
}

const EARTH_RADIUS_KM = 6371;
const KM_PER_DEGREE = (EARTH_RADIUS_KM * Math.PI) / 180;

let zonesPromise: Promise<EuropeanClimateZonePolygonFeature[]> | null = null;

/** The polygons are large, so they load in their own chunk on first use; a failed load is retried next time. */
function loadZones(): Promise<EuropeanClimateZonePolygonFeature[]> {
  zonesPromise ??= import("./eu27ClimateZonePolygons").then(
    (module) => module.EU27_CLIMATE_ZONE_POLYGONS,
  );
  zonesPromise.catch(() => {
    zonesPromise = null;
  });
  return zonesPromise;
}

function inBoundingBox(
  coords: Coordinates,
  [minLng, minLat, maxLng, maxLat]: EuropeanClimateZonePolygonFeature["bbox"],
): boolean {
  return (
    coords.lng >= minLng &&
    coords.lng <= maxLng &&
    coords.lat >= minLat &&
    coords.lat <= maxLat
  );
}

function rings(feature: EuropeanClimateZonePolygonFeature): Position[][] {
  const { geometry } = feature;
  return geometry.type === "Polygon"
    ? geometry.coordinates
    : geometry.coordinates.flat();
}

/** Distance from the point to the zone's nearest edge, on a local flat projection around the point. */
function distanceToEdgesKm(
  coords: Coordinates,
  feature: EuropeanClimateZonePolygonFeature,
): number {
  const kmPerLngDegree = KM_PER_DEGREE * Math.cos((coords.lat * Math.PI) / 180);
  const project = ([lng, lat]: Position): [number, number] => [
    (lng - coords.lng) * kmPerLngDegree,
    (lat - coords.lat) * KM_PER_DEGREE,
  ];

  let nearest = Infinity;
  for (const ring of rings(feature)) {
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = project(ring[i - 1]);
      const [x1, y1] = project(ring[i]);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const lengthSquared = dx * dx + dy * dy;
      const t =
        lengthSquared === 0
          ? 0
          : Math.max(0, Math.min(1, -(x0 * dx + y0 * dy) / lengthSquared));
      nearest = Math.min(nearest, Math.hypot(x0 + t * dx, y0 + t * dy));
    }
  }
  return nearest;
}

/**
 * Climate zone at a point. With a country code, a point outside every zone
 * (offshore at the polygons' resolution) takes that country's nearest zone.
 */
export async function detectClimateZone(
  coords: Coordinates,
  countryCode?: string | null,
): Promise<ClimateZoneMatch | null> {
  const zones = await loadZones();
  const point: Position = [coords.lng, coords.lat];

  const containing = zones.find(
    (feature) =>
      inBoundingBox(coords, feature.bbox) &&
      booleanPointInPolygon(point, feature),
  );
  if (containing) return { zone: containing.properties.zone };

  let nearest: ClimateZoneMatch | null = null;
  for (const feature of zones) {
    if (feature.properties.iso2 !== countryCode) continue;
    const distanceKm = distanceToEdgesKm(coords, feature);
    if (!nearest || distanceKm < nearest.distanceKm!) {
      nearest = { zone: feature.properties.zone, distanceKm };
    }
  }
  return nearest;
}
