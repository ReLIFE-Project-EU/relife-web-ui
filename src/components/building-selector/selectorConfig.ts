import {
  IconBuilding,
  IconBuildingCommunity,
  IconHome,
} from "@tabler/icons-react";
import type { BuildingSelectorDraft, BuildingSelectorHost } from "./types";
import { findCategoryDef } from "../../constants/archetypeCategories";
import { relifeConcepts } from "../../constants/relifeConcepts";
import { floorAreaPerFloor } from "../../utils/archetypeModifier";

type NumericDraftField = {
  [Key in keyof BuildingSelectorDraft]: BuildingSelectorDraft[Key] extends
    | number
    | string
    ? Key
    : never;
}[keyof BuildingSelectorDraft];

export interface AdjustmentField {
  key: NumericDraftField;
  label: string;
  min: number;
  max: number;
  step?: number;
  decimalScale?: number;
  /** Short note under the input on what the value affects. */
  description?: string;
}

export interface SelectorCopy {
  /** Omitted where the host already titles the selector. */
  title?: string;
  description: string;
  accentColor: string;
  selectedLabel: string;
  chooseLabel: string;
  archetypeTitle: string;
  locationTitle: string;
  renovationTitle: string;
  adjustmentTitle: string;
}

export const LIMITED_FIELDS: AdjustmentField[] = [
  {
    key: "floorArea",
    label: relifeConcepts["total-floor-area"].label,
    min: 10,
    max: 1000,
  },
  { key: "numberOfFloors", label: "Number of floors", min: 1, max: 20 },
  {
    key: "floorHeight",
    label: "Floor height (m)",
    min: 2,
    max: 6,
    step: 0.1,
    decimalScale: 1,
  },
];

export const BUILDING_MODE_TEXT = "These values describe the whole building.";
export const FLAT_MODE_TEXT = "These values describe one flat.";
export const VALUATION_GROUP_TITLE = "Property valuation";

const isFloorCount = (field: AdjustmentField) => field.key === "numberOfFloors";

/** Geometry fields relabeled for flat-unit mode: the floor area describes
 *  the user's apartment while the floor height still describes the building. */
export const FLAT_LIMITED_FIELDS: AdjustmentField[] = LIMITED_FIELDS.filter(
  (field) => !isFloorCount(field),
).map((field) => {
  if (field.key === "floorArea") {
    return {
      ...field,
      label: relifeConcepts["apartment-floor-area"].label,
      description: "Sets your flat's share",
    };
  }
  if (field.key === "floorHeight") {
    return { ...field, description: "Applies to the whole building" };
  }
  return field;
});

/** In flat-unit mode the building's floor count only feeds the valuation. */
export const FLAT_VALUATION_FIELDS: AdjustmentField[] = LIMITED_FIELDS.filter(
  isFloorCount,
).map((field) => ({ ...field, label: "Floors in the building" }));

export const FULL_FIELD_GROUPS: {
  title: string;
  fields: AdjustmentField[];
}[] = [
  { title: "Geometry", fields: LIMITED_FIELDS },
  {
    title: "Thermal envelope",
    fields: [
      {
        key: "wallUValue",
        label: "Wall U-value (W/m²K)",
        min: 0.1,
        max: 5,
        step: 0.1,
        decimalScale: 2,
      },
      {
        key: "roofUValue",
        label: "Roof U-value (W/m²K)",
        min: 0.1,
        max: 5,
        step: 0.1,
        decimalScale: 2,
      },
      {
        key: "windowUValue",
        label: "Window U-value (W/m²K)",
        min: 0.1,
        max: 5,
        step: 0.1,
        decimalScale: 2,
      },
    ],
  },
  {
    title: "Setpoints and occupancy",
    fields: [
      {
        key: "heatingSetpoint",
        label: "Heating setpoint (°C)",
        min: 15,
        max: 22,
      },
      {
        key: "coolingSetpoint",
        label: "Cooling setpoint (°C)",
        min: 24,
        max: 30,
      },
      {
        key: "numberOfOccupants",
        label: "Number of occupants",
        min: 1,
        max: 50,
      },
    ],
  },
];

export const SELECTOR_COPY: Record<BuildingSelectorHost, SelectorCopy> = {
  hra: {
    title: "Find the home most like yours",
    description: "Choose your country, the type of home and when it was built.",
    accentColor: "orange",
    selectedLabel: "Selected",
    chooseLabel: "Choose this",
    archetypeTitle: "1. Typical home",
    locationTitle: "2. Location",
    renovationTitle: "3. Previous renovation",
    adjustmentTitle: "4. Adjust to my home",
  },
  pra: {
    description: "Choose the country, building type and construction period.",
    accentColor: "teal",
    selectedLabel: "Selected",
    chooseLabel: "Select",
    archetypeTitle: "1. Reference building",
    locationTitle: "2. Location",
    renovationTitle: "3. Previous renovation",
    adjustmentTitle: "4. Customize simulation parameters",
  },
};

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
    value,
  );
}

export function formatFloorArea(value: number): string {
  return `${formatNumber(value)} m²`;
}

export function formatPerFloorArea(
  totalFloorArea: number,
  floors: number,
): string {
  return `${formatFloorArea(floorAreaPerFloor(totalFloorArea, floors))} per floor`;
}

/** Smallest difference from the archetype that counts as a change. */
export const MIN_DRAFT_CHANGE = 0.05;

/** Pin coordinates are kept and shown to about 10 m. */
export const COORDINATE_DECIMALS = 4;

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(COORDINATE_DECIMALS)}, ${lng.toFixed(COORDINATE_DECIMALS)}`;
}

export function getBuildingIcon(category: string) {
  const code = findCategoryDef(category)?.code;
  if (code === "SFH") return IconHome;
  if (code === "MFH") return IconBuildingCommunity;
  return IconBuilding;
}

export function getCategoryLabel(category: string): string {
  return findCategoryDef(category)?.displayLabel ?? category;
}
