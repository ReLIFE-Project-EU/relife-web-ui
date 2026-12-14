// @vitest-environment jsdom
import React from "react";
import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { RecommendationHero } from "../../../../src/features/home-assistant/components/results/RecommendationHero";
import type { RankingStatus } from "../../../../src/features/home-assistant/components/results/rankingStatus";
import type { RenovationScenario } from "../../../../src/types/renovation";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
});
afterEach(cleanup);

const home: RenovationScenario = {
  id: "current",
  label: "Today",
  packageId: null,
  measureIds: [],
  measures: [],
  annualEnergyNeeds: 10000,
  heatingCoolingNeeds: 10000,
};

function showRecommendation(status: RankingStatus) {
  const content: React.ReactElement = (
    <MantineProvider env="test">
      <RecommendationHero
        currentScenario={home}
        rankedScenarios={[
          {
            ...home,
            id: "walls",
            label: "Wall insulation",
            packageId: "walls",
            measureIds: ["wall-insulation"],
            measures: ["Wall insulation"],
          },
        ]}
        financialResults={{}}
        status={status}
        personas={[]}
        selectedPersona="cost-optimization"
        selectedScenarioId={null}
        onSelectPersona={vi.fn()}
        onSelectScenario={vi.fn()}
      />
    </MantineProvider>
  );
  render(content);
}

test.each<RankingStatus>([
  { kind: "failed", message: "Ranking failed" },
  { kind: "cannot-rank", reason: "too-few-packages" },
  { kind: "loading" },
])("no package is marked first while ranking is $kind", (status) => {
  showRecommendation(status);
  expect(
    screen.getByRole("region", { name: "Recommended package" }).textContent,
  ).not.toContain("#1");
});

test("the top package has a readable numeric rank in the ranking list", () => {
  showRecommendation({
    kind: "ready",
    ranking: [{ scenarioId: "walls", score: 0.9, rank: 1 }],
    stale: false,
  });
  expect(
    screen.getByRole("button", { name: /^1\s*Wall insulation$/ }),
  ).toBeDefined();
});
