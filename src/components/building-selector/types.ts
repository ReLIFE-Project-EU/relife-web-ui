import type {
  ArchetypeDetails,
  BuildingModifications,
} from "../../types/archetype";
import type { ArchetypeInfo } from "../../types/forecasting";
import type { IBuildingService } from "../../services/types";

export type BuildingSelectorHost = "hra" | "pra";
export type BuildingSelectorAdjustmentScope = "limited" | "full";
export type ApartmentLocation = "bottom" | "middle" | "top";

export type BuildingSelectorService = Pick<
  IBuildingService,
  "detectCountryFromCoords" | "getArchetypeDetails" | "getArchetypes"
>;

export interface BuildingSelectorCoordinates {
  lat: number;
  lng: number;
}

export interface BuildingSelectorSelection {
  /** User's map pin; null while the building stays at the catalogue location. */
  coords: BuildingSelectorCoordinates | null;
  country: string;
  category: string;
  constructionPeriod: string;
  archetype: ArchetypeInfo;
  details: ArchetypeDetails;
  floorArea: number;
  numberOfFloors: number;
  floorHeight: number;
  apartmentLocation?: ApartmentLocation;
  floorNumber?: number;
  modifications?: BuildingModifications;
}

export interface BuildingSelectorInitialValue {
  coords?: Partial<BuildingSelectorCoordinates> | null;
  archetype?: ArchetypeInfo | null;
  floorArea?: number | null;
  numberOfFloors?: number | null;
  apartmentLocation?: ApartmentLocation;
  modifications?: BuildingModifications;
}

export interface BuildingSelectorDraft {
  floorArea: number | string;
  numberOfFloors: number | string;
  floorHeight: number | string;
  apartmentLocation: ApartmentLocation | null;
  wallUValue: number | string;
  roofUValue: number | string;
  windowUValue: number | string;
  floorUValue: number | string;
  /** Renovation period chosen for each part; null when not renovated. */
  wallRenovation: string | null;
  roofRenovation: string | null;
  floorRenovation: string | null;
  windowRenovation: string | null;
  heatingSetpoint: number | string;
  coolingSetpoint: number | string;
  numberOfOccupants: number | string;
}

export interface BuildingSelectorHandle {
  /** Reset the selector to its empty initial state. */
  reset(): void;
}
