/**
 * The building Forecasting actually ran, plus the modeled home it stands for.
 *
 * EnergyService (HRA, PRA) and the RSE portfolio setup create it; energy
 * scaling, cost, carbon and the ECM request read every geometry fact from it.
 * Imports carry `.ts` extensions because the RSE cache seed script loads this
 * module under Node's type stripping.
 */

import type { BuildingPayload } from "../types/archetype";
import type { ClimateZone } from "../utils/geo/climateZoneDetector.ts";
import {
  applyFloorAreaModification,
  surfaceAreasFromBui,
} from "../utils/archetypeModifier.ts";
import { pvKwpFromRoofArea } from "./pvConfig.ts";

export interface SimulatedBuilding {
  archetype: { category: string; country: string; name: string };
  /** The BUI Forecasting ran: the catalogue one, or the validated adjusted one, at the simulation location. */
  bui: BuildingPayload;
  /** Present for an adjusted archetype; sent with the custom ECM request. */
  adjustment?: { system: unknown; uni11300Config: unknown };
  /** Present for an unadjusted archetype at the user's location: its own catalogue system and settings, sent with the BUI. */
  atUserLocation?: { system: unknown; uni11300Config: unknown };
  /** Floor area of the modeled home (m²). */
  modeledFloorArea: number;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export type SimulationLocationSource = "user" | "catalogue";

export type SimulationLocation = Coordinates & {
  source: SimulationLocationSource;
  /** Absent when the point is outside every zone or the zones failed to load. */
  zone?: ClimateZone;
};

/** Where a building is simulated: the user's location when given, else the catalogue's. */
export function simulationLocation(
  catalogueBui: BuildingPayload,
  userLocation: Coordinates | null,
): SimulationLocation {
  return userLocation
    ? { ...userLocation, source: "user" }
    : {
        lat: catalogueBui.building.latitude,
        lng: catalogueBui.building.longitude,
        source: "catalogue",
      };
}

/** The same building at other coordinates; Forecasting reads weather and solar data there. */
export function buiAt(
  bui: BuildingPayload,
  location: Coordinates,
): BuildingPayload {
  return {
    ...bui,
    building: {
      ...bui.building,
      latitude: location.lat,
      longitude: location.lng,
    },
  };
}

export function simulatedFloorArea(building: SimulatedBuilding): number {
  return building.bui.building.net_floor_area;
}

/** Modeled home floor area over simulated floor area; scales every output. */
export function energyScaleFactor(building: SimulatedBuilding): number {
  return building.modeledFloorArea / simulatedFloorArea(building);
}

/** Array covering the simulated building's whole roof, as sent to Forecasting. */
export function simulatedPvKwp(building: SimulatedBuilding): number | null {
  return pvKwpFromRoofArea(surfaceAreasFromBui(building.bui).roofM2);
}

/** The modeled home's share of the simulated array. Clamping first keeps a flat's share small. */
export function modeledPvKwp(building: SimulatedBuilding): number | null {
  const kwp = simulatedPvKwp(building);
  return kwp === null ? null : kwp * energyScaleFactor(building);
}

/** The modeled home's share of the heating capacity Forecasting ran (W → kW). */
export function modeledHeatingCapacityKw(
  building: SimulatedBuilding,
): number | null {
  const watts =
    building.bui.building_parameters?.system_capacities?.heating_capacity;
  if (typeof watts !== "number" || !Number.isFinite(watts) || watts <= 0) {
    return null;
  }
  return (watts / 1000) * energyScaleFactor(building);
}

/**
 * Envelope that cost and carbon quantities come from, scaled by the same
 * factor as the energy results so all three describe the same home.
 */
export function envelopeForPricing(
  building: SimulatedBuilding,
): BuildingPayload {
  return energyScaleFactor(building) === 1
    ? building.bui
    : applyFloorAreaModification(building.bui, building.modeledFloorArea);
}
