// @vitest-environment jsdom

import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, describe, expect, test, vi } from "vitest";
import { BuildingSelector } from "../../../src/components/building-selector";
import type {
  BuildingSelectorInitialValue,
  BuildingSelectorService,
} from "../../../src/components/building-selector";
import { theme } from "../../../src/theme";
import type { ArchetypeDetails } from "../../../src/types/archetype";
import type { ArchetypeInfo } from "../../../src/types/forecasting";

vi.mock(
  "../../../src/components/building-selector/BuildingSelectorMap",
  () => ({ BuildingSelectorMap: () => null }),
);

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

Object.defineProperty(window, "ResizeObserver", {
  writable: true,
  value: ResizeObserverMock,
});

afterEach(() => {
  cleanup();
});

const franceArchetype: ArchetypeInfo = {
  category: "Single Family House",
  country: "France",
  name: "FR_SFH_1980_1989",
};

const germanyArchetype: ArchetypeInfo = {
  category: "Single Family House",
  country: "Germany",
  name: "DE_SFH_1990_1999",
};

const irelandApartmentArchetype: ArchetypeInfo = {
  category: "Apartment buildings",
  country: "Ireland",
  name: "IE_AB_1980_1989",
};

function createDetails(
  archetype: ArchetypeInfo,
  overrides: Partial<ArchetypeDetails> = {},
): ArchetypeDetails {
  return {
    ...archetype,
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
      lat: archetype.country === "Germany" ? 52.52 : 48.8566,
      lng: archetype.country === "Germany" ? 13.405 : 2.3522,
    },
    bui: {} as ArchetypeDetails["bui"],
    system: {} as ArchetypeDetails["system"],
    ...overrides,
  };
}

function createService(
  overrides: Partial<BuildingSelectorService> = {},
): BuildingSelectorService {
  const archetypes = [franceArchetype, germanyArchetype];
  const detailsByName = new Map(
    archetypes.map((archetype) => [archetype.name, createDetails(archetype)]),
  );

  return {
    detectCountryFromCoords: vi.fn(() => "France"),
    getArchetypeDetails: vi.fn(async (archetype) => {
      const details = detailsByName.get(archetype.name);
      if (!details) throw new Error("Unknown archetype");
      return details;
    }),
    getArchetypes: vi.fn(async () => archetypes),
    ...overrides,
  };
}

function renderSelector({
  service = createService(),
  initialValue,
  flatUnitMode = false,
  host = "hra",
  onSelectionChange = vi.fn(),
}: {
  service?: BuildingSelectorService;
  initialValue?: BuildingSelectorInitialValue;
  flatUnitMode?: boolean;
  host?: "hra" | "pra";
  onSelectionChange?: Parameters<
    typeof BuildingSelector
  >[0]["onSelectionChange"];
} = {}) {
  const view = render(
    <React.Fragment>
      <MantineProvider theme={theme}>
        <BuildingSelector
          service={service}
          host={host}
          adjustmentScope={host === "hra" ? "limited" : "full"}
          flatUnitMode={flatUnitMode}
          initialValue={initialValue}
          onSelectionChange={onSelectionChange}
        />
      </MantineProvider>
    </React.Fragment>,
  );

  return { ...view, onSelectionChange };
}

describe("BuildingSelector", () => {
  test("reinitializes when initialValue changes while mounted", async () => {
    const multiFamily = { ...germanyArchetype, category: "Multi family House" };
    const service = createService({
      getArchetypes: vi.fn(async () => [
        irelandApartmentArchetype,
        multiFamily,
      ]),
      getArchetypeDetails: vi.fn(async (ref) =>
        createDetails(ref, { floorArea: 500 }),
      ),
    });
    const initialValue: BuildingSelectorInitialValue = {
      archetype: irelandApartmentArchetype,
      apartmentLocation: "top",
    };
    const nextInitialValue: BuildingSelectorInitialValue = {
      archetype: multiFamily,
      apartmentLocation: "top",
    };

    const { rerender } = renderSelector({
      service,
      initialValue,
      flatUnitMode: true,
    });
    await screen.findAllByText(/Ireland/);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByLabelText(/Apartment floor area/)).toBeTruthy();

    rerender(
      <MantineProvider theme={theme}>
        <BuildingSelector
          service={service}
          host="hra"
          adjustmentScope="limited"
          flatUnitMode
          initialValue={nextInitialValue}
          onSelectionChange={vi.fn()}
        />
      </MantineProvider>,
    );

    await waitFor(() =>
      expect(screen.queryAllByText("Germany").length).toBeGreaterThan(0),
    );
    expect(service.getArchetypeDetails).toHaveBeenCalledWith(multiFamily);
    expect(screen.queryByLabelText(/Apartment floor area/)).toBeNull();
    expect(screen.queryByLabelText("Apartment level")).toBeNull();
    expect(
      (screen.getByLabelText(/Total floor area/) as HTMLInputElement).value,
    ).toBe("500");
  });

  test("applies flat-mode geometry edits without customizing the simulation", async () => {
    for (const host of ["hra", "pra"] as const) {
      const onSelectionChange = vi.fn();
      renderSelector({
        host,
        service: createService({
          getArchetypes: vi.fn(async () => [irelandApartmentArchetype]),
          getArchetypeDetails: vi.fn(async () =>
            createDetails(irelandApartmentArchetype, { floorArea: 2248.94 }),
          ),
        }),
        initialValue: { archetype: irelandApartmentArchetype },
        flatUnitMode: true,
        onSelectionChange,
      });

      fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
      const apply = (await screen.findByRole("button", {
        name: "Apply adjustments",
      })) as HTMLButtonElement;
      expect(apply.disabled).toBe(true);

      // Neither field becomes a BuildingModification, so the Apply gate has to
      // notice the draft itself.
      fireEvent.change(screen.getByLabelText(/Apartment floor area/), {
        target: { value: "120" },
      });
      await waitFor(() => expect(apply.disabled).toBe(false));

      fireEvent.change(screen.getByLabelText("Floors in the building"), {
        target: { value: "12" },
      });
      onSelectionChange.mockClear();
      fireEvent.click(apply);

      await waitFor(() => expect(onSelectionChange).toHaveBeenCalled());
      const published = onSelectionChange.mock.calls.at(-1)?.[0];
      expect(published).toMatchObject({
        floorArea: 120,
        numberOfFloors: 12,
        floorNumber: 6,
      });
      expect(published?.modifications).toBeUndefined();
      cleanup();
    }
  });
});
