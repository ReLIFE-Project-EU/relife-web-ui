/**
 * ResultsStep Component
 * Screen 3: Recommendation-first dashboard built around the active MCDA
 * persona. Auto-ranks scenarios whenever the persona changes. The
 * recommendation comes first, then every package side by side, then the
 * details of the selected package.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  Alert,
  Box,
  Flex,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconLayoutGrid } from "@tabler/icons-react";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";
import { BreakEvenDeepDive } from "../results/BreakEvenDeepDive";
import { CompareAllTable } from "../results/CompareAllTable";
import { EnergyDeepDive } from "../results/EnergyDeepDive";
import { FinancialDeepDive } from "../results/FinancialDeepDive";
import { RecommendationHero } from "../results/RecommendationHero";
import { ScenarioTabs } from "../results/ScenarioTabs";
import { getEffectiveDetailScenarioId } from "../results/financialSelection";
import {
  deriveRankingStatus,
  orderByRank,
  rankingOf,
} from "../results/rankingStatus";
import { ErrorAlert, StepNavigation } from "../shared";
import classes from "../results/ResultsLayout.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";
import type { ScenarioId } from "../../context/types";
import { LineageLink } from "../../../lineage";

const PACKAGE_DETAILS = "package-details";

const RECOMMENDATION_ERROR =
  "We couldn’t complete the recommendation. Try again.";

export function ResultsStep() {
  const { state, dispatch, gasTariff, electricityTariff } = useHomeAssistant();
  const { mcda } = useHomeAssistantServices();
  const {
    scenarios,
    financialResults,
    selectedPersona,
    mcdaRanking,
    isRanking,
    funding,
    breakEvenEstimates,
  } = state;
  // Only an assessment has the figures a recommendation is ranked on.
  const isAssessment = state.analysisLevel === "assessment";

  // Memoized so the auto-rank effect below can depend on them without
  // re-running on every render (filter/find create fresh references).
  const currentScenario = useMemo(
    () => scenarios.find((s) => s.id === "current"),
    [scenarios],
  );
  const renovationScenarios = useMemo(
    () => scenarios.filter((s) => s.id !== "current"),
    [scenarios],
  );
  const personas = mcda.getPersonas();

  const rankingStatus = deriveRankingStatus({
    scenarios,
    financialResults,
    ranking: mcdaRanking,
    isRanking,
    error: state.error,
  });
  const rankable = rankingStatus.kind !== "cannot-rank";
  const ranking = rankingOf(rankingStatus);
  // One package order for every surface on the screen.
  const rankedScenarios = useMemo(
    () => orderByRank(renovationScenarios, ranking),
    [renovationScenarios, ranking],
  );

  // Auto-rank: trigger an MCDA call whenever the active persona or the
  // ranking inputs change (and on first reach of step 3 once enough data is
  // available). The cancelled flag keeps overlapping runs latest-wins.
  useEffect(() => {
    if (!rankable || !currentScenario) return;
    let cancelled = false;
    const run = async () => {
      dispatch({ type: "START_RANKING" });
      try {
        const ranking = await mcda.rank(
          [currentScenario, ...renovationScenarios],
          financialResults,
          selectedPersona,
        );
        if (!cancelled) dispatch({ type: "SET_RANKING", ranking });
      } catch {
        if (cancelled) return;
        dispatch({
          type: "RANKING_ERROR",
          error: RECOMMENDATION_ERROR,
        });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [
    selectedPersona,
    rankable,
    currentScenario,
    renovationScenarios,
    financialResults,
    mcda,
    dispatch,
  ]);

  // Selected scenario for the deep-dive. Defaults to the current winner once
  // ranking is available; explicit user selections only need to still exist.
  const [selectedDetailId, setSelectedDetailId] = useState<ScenarioId | null>(
    null,
  );
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const detailsControl = useRef<HTMLButtonElement>(null);
  const winnerId = ranking?.[0]?.scenarioId ?? null;

  // Snap the deep-dive selection to the winner when it changes, using the
  // render-time "adjust state on change" pattern instead of an effect.
  const [prevWinnerId, setPrevWinnerId] = useState<ScenarioId | null>(null);
  if (winnerId !== prevWinnerId) {
    setPrevWinnerId(winnerId);
    if (winnerId) setSelectedDetailId(winnerId);
  }

  const effectiveSelectedId = getEffectiveDetailScenarioId(
    renovationScenarios,
    financialResults,
    selectedDetailId,
  );
  const fallbackSelectedId =
    effectiveSelectedId ?? renovationScenarios[0]?.id ?? null;

  const selectedScenario = renovationScenarios.find(
    (s) => s.id === fallbackSelectedId,
  );
  const selectedResult = selectedScenario
    ? financialResults[selectedScenario.id]
    : undefined;
  const selectedBreakEven = selectedScenario
    ? breakEvenEstimates[selectedScenario.id]
    : undefined;
  const handlePrevious = () => {
    dispatch({ type: "PREV_STEP" });
  };

  const handleSelectPersona = (personaId: string) => {
    dispatch({ type: "SELECT_PERSONA", persona: personaId });
  };

  const revealScenario = (scenarioId: ScenarioId) => {
    setSelectedDetailId(scenarioId);
    setOpenPanel(PACKAGE_DETAILS);
    requestAnimationFrame(() => {
      detailsControl.current?.focus({ preventScroll: true });
      detailsControl.current?.scrollIntoView({ behavior: "smooth" });
    });
  };

  // Validate the archetype match. Unusable matches block the Results step
  // with a structured diagnostic; low-confidence matches render below as a
  // yellow banner above the recommendation while the rest of the screen still
  // works. We compute this once per render — validateEstimation is pure.
  const estimationDiagnostic = state.estimation?.diagnostic ?? null;

  if (scenarios.length === 0) {
    return (
      <Box>
        <Alert color="yellow">Complete step 2 first.</Alert>
        <StepNavigation
          currentStep={2}
          totalSteps={3}
          onPrevious={handlePrevious}
          previousLabel="Back to renovation options"
        />
      </Box>
    );
  }

  if (estimationDiagnostic?.level === "unusable") {
    return (
      <Stack gap="lg">
        <Box>
          <Title order={2} mb="xs">
            Your renovation results
          </Title>
        </Box>
        <ErrorAlert
          color="yellow"
          title="We can't model this building"
          error={
            <Stack gap={6}>
              {estimationDiagnostic.reasons.map((reason, idx) => (
                <Text key={`${reason.code}-${idx}`} size="sm">
                  {reason.message}
                </Text>
              ))}
              {estimationDiagnostic.remediation && (
                <Text size="sm" fw={500}>
                  {estimationDiagnostic.remediation}
                </Text>
              )}
            </Stack>
          }
        />
        <StepNavigation
          currentStep={2}
          totalSteps={3}
          onPrevious={handlePrevious}
          previousLabel="Back to renovation options"
        />
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Flex
        direction={{ base: "column", md: "row" }}
        align="flex-start"
        gap="md"
      >
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Title order={2} mb="xs">
            Your renovation results
          </Title>
          {isAssessment && (
            <Text c="dimmed" size="sm">
              Your best option based on what matters most to you.
            </Text>
          )}
        </Box>
        <LineageLink scope="hra" />
      </Flex>

      {estimationDiagnostic?.level === "low-confidence" && (
        <ErrorAlert
          color="yellow"
          title="Low-confidence estimate"
          error={
            <Stack gap={4}>
              {estimationDiagnostic.reasons.map((reason, idx) => (
                <Text key={`${reason.code}-${idx}`} size="sm">
                  {reason.message}
                </Text>
              ))}
              {estimationDiagnostic.remediation && (
                <Text size="sm">{estimationDiagnostic.remediation}</Text>
              )}
            </Stack>
          }
        />
      )}

      {isAssessment && (
        <RecommendationHero
          currentScenario={currentScenario}
          rankedScenarios={rankedScenarios}
          financialResults={financialResults}
          status={rankingStatus}
          personas={personas}
          selectedPersona={selectedPersona}
          selectedScenarioId={fallbackSelectedId}
          onSelectPersona={handleSelectPersona}
          onSelectScenario={revealScenario}
        />
      )}

      <section className={classes.panel} aria-label="Comparison">
        <CompareAllTable
          current={currentScenario}
          rankedScenarios={rankedScenarios}
          financialResults={financialResults}
          breakEvenEstimates={isAssessment ? undefined : breakEvenEstimates}
          projectLifetime={state.building.projectLifetime}
          gasTariffEurPerKwh={gasTariff.eurPerKwh}
          electricityTariffEurPerKwh={electricityTariff.eurPerKwh}
          ranking={ranking}
          onSelectScenario={revealScenario}
        />
      </section>

      {rankedScenarios.length > 0 ? (
        <Accordion
          classNames={{ content: classes.details }}
          chevronPosition="right"
          variant="default"
          transitionDuration={0}
          value={openPanel}
          onChange={setOpenPanel}
        >
          <Accordion.Item value={PACKAGE_DETAILS}>
            <Accordion.Control
              ref={detailsControl}
              style={{ scrollMarginTop: "var(--app-shell-header-height)" }}
              icon={
                <ThemeIcon color="gray" variant="transparent" size="sm">
                  <IconLayoutGrid size={16} />
                </ThemeIcon>
              }
            >
              <Flex component="span" align="center" justify="space-between">
                Package details
                <Text span size="xs" c="dimmed" visibleFrom="sm" mr="md">
                  {isAssessment
                    ? "Energy, financials and cash flow"
                    : "Measures, energy and financials"}
                </Text>
              </Flex>
            </Accordion.Control>
            <Accordion.Panel>
              <ScenarioTabs
                rankedScenarios={rankedScenarios}
                winnerId={winnerId}
                selectedScenarioId={fallbackSelectedId}
                onSelectScenario={setSelectedDetailId}
              />

              {selectedScenario && currentScenario ? (
                <Stack className={shared.deep} gap="md">
                  <EnergyDeepDive
                    current={currentScenario}
                    selected={selectedScenario}
                    projectLifetime={state.building.projectLifetime}
                    floorArea={state.estimation?.simulated.modeledFloorArea}
                  />
                  {isAssessment ? (
                    <FinancialDeepDive
                      selected={selectedScenario}
                      result={selectedResult}
                      funding={funding}
                    />
                  ) : selectedBreakEven ? (
                    <BreakEvenDeepDive
                      estimate={selectedBreakEven}
                      projectLifetime={state.building.projectLifetime}
                    />
                  ) : null}
                </Stack>
              ) : (
                <Text c="dimmed" size="sm">
                  Select a package above to inspect its details.
                </Text>
              )}
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      ) : null}

      <StepNavigation
        currentStep={2}
        totalSteps={3}
        onPrevious={handlePrevious}
        previousLabel="Back to renovation options"
        onStartOver={() => dispatch({ type: "RESET" })}
      />
    </Stack>
  );
}
