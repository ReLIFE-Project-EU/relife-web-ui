/**
 * Shared driver for the BuildingSelector component
 * (src/components/building-selector/). Used by the HRA step 1 and the PRA
 * manual-add drawer, which host the same component with different copy.
 *
 * The building stays at the archetype's catalogue location, so no map
 * interaction is needed.
 */

import { expect, type Locator, type Page } from "@playwright/test";

export async function chooseArchetype(
  page: Page,
  root: Page | Locator,
  opts: { country: string; buildingType: string; period: string },
): Promise<void> {
  // Dropdowns render their options in a body-level portal, so option clicks
  // go through `page` even when the selector lives inside a drawer.
  await root.getByRole("textbox", { name: "Country" }).click();
  await page.getByRole("option", { name: opts.country, exact: true }).click();

  await root.getByRole("radio", { name: opts.buildingType }).click();

  await root.getByRole("textbox", { name: "Construction period" }).click();
  await page.getByRole("option", { name: opts.period, exact: true }).click();

  // The archetype is selected asynchronously (details fetch); the location
  // section appears once the selection has been published.
  await expect(root.getByText("2. Location", { exact: true })).toBeVisible();
}
