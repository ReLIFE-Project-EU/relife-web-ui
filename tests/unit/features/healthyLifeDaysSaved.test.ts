import { describe, expect, test } from "vitest";
import { formatHealthyLifeDaysSaved } from "../../../src/features/home-assistant/utils/formatters";

// A wrong sign would present a package that harms health as one that helps.
describe("formatHealthyLifeDaysSaved", () => {
  test("reads a positive figure as days saved", () => {
    expect(formatHealthyLifeDaysSaved(0.4)).toBe("≈0.40 days saved");
  });

  test("reads a negative figure as more days lost", () => {
    expect(formatHealthyLifeDaysSaved(-0.12)).toBe("≈0.12 more days lost");
  });

  test("keeps the direction for figures too small to print", () => {
    expect(formatHealthyLifeDaysSaved(0.004)).toBe("<0.01 days saved");
    expect(formatHealthyLifeDaysSaved(-0.004)).toBe("<0.01 more days lost");
  });

  test("reads no change as zero days saved", () => {
    expect(formatHealthyLifeDaysSaved(0)).toBe("0.00 days saved");
  });

  test("reports a missing figure as unavailable", () => {
    expect(formatHealthyLifeDaysSaved(undefined)).toBe("Unavailable");
  });
});
