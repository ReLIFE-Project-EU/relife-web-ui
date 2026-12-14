/**
 * BuildingDrillDownModal
 * Per-building results breakdown shown in a Mantine Modal.
 *
 * Pulls only existing fields from `BuildingAnalysisResult`. Falls back
 * gracefully when professional risk analytics are missing.
 *
 * The verdict (lifetime NPV and payback) sits in a sticky header rather than
 * in the metric grid, so it stays readable while the risk detail is scrolled.
 */

import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import { IconArrowRight, IconInfoCircle, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { ConceptMetricCard } from "../../../../components/shared/ConceptMetricCard";
import { ConceptExplainer } from "../../../../components/shared/ConceptExplainer";
import {
  MEASURE_ALREADY_MET_LABEL,
  relifeConcepts,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import { ErrorAlert } from "../../../../components/shared/ErrorAlert";
import { MeasureCostTable } from "../../../../components/shared/MeasureCostTable";
import { MetricEyebrow } from "../../../../components/shared/MetricEyebrow";
import { ReadingText } from "../../../../components/shared/ReadingText";
import { SimulationLocationBadges } from "../../../../components/shared/SimulationLocationBadges";
import { readMetric } from "../../../../services/appraisalReadout";
import {
  appraisedFigures,
  resolveSavingsAvailability,
  savingsAvailabilityExplanation,
  savingsAvailabilityLabel,
} from "../../../../services/savingsState";
import {
  formatDecimal,
  formatNumber,
  formatTonnageCo2,
  getEnergyReduction,
} from "../../../../utils/formatters";
import { computeLifetimeCarbonKgCo2e } from "../../../../services/carrierSavingsService";
import { energyPerSquareMetre } from "../../../../services/energyUtils";
import { formatArchetypeName } from "../../../../utils/archetypeLabels";
import { CashFlowChart } from "../../../../components/shared/CashFlowChart";
import { baselineScenarioOf, renovatedOf } from "../../services/scenarioLookup";
import type { PRABuilding, BuildingAnalysisResult } from "../../context/types";
import { usePortfolioAdvisorServices } from "../../hooks/usePortfolioAdvisorServices";
import { FinancialRiskAnalytics } from "./FinancialRiskAnalytics";

const MODAL_WIDTH = 880;
const KG_PER_TONNE = 1000;

interface BuildingDrillDownModalProps {
  opened: boolean;
  onClose: () => void;
  building?: PRABuilding;
  result?: BuildingAnalysisResult;
  projectLifetime?: number;
}

/** One half of the header verdict: an uppercase eyebrow over a large figure. */
function VerdictStat({
  conceptId,
  value,
  color,
}: {
  conceptId: ConceptId;
  value: ReactNode;
  color?: string;
}) {
  return (
    <Stack gap={0} align="flex-end">
      <Group gap={4} wrap="nowrap">
        <MetricEyebrow>{relifeConcepts[conceptId].label}</MetricEyebrow>
        <ConceptExplainer conceptId={conceptId} />
      </Group>
      <Text
        fz={22}
        fw={700}
        c={color}
        style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
      >
        {value}
      </Text>
    </Stack>
  );
}

/** A figure before and after renovation: the old value dimmed, then the new one. */
function BeforeAfter({ before, after }: { before: string; after: string }) {
  return (
    <Group gap="xs" wrap="nowrap" align="baseline">
      <Text span fz="md" fw={500} c="dimmed">
        {before}
      </Text>
      <IconArrowRight size={14} color="var(--mantine-color-gray-5)" />
      <Text span fz={20} fw={600}>
        {after}
      </Text>
    </Group>
  );
}

/** Tile with one energy figure per m² of floor area, before and after renovation. */
function EnergyPerSquareMetreCard({
  conceptId,
  before,
  after,
  floorArea,
}: {
  conceptId: ConceptId;
  before: number | undefined;
  after: number | undefined;
  floorArea: number | undefined;
}) {
  const beforePerM2 = energyPerSquareMetre(before, floorArea);
  const afterPerM2 = energyPerSquareMetre(after, floorArea);
  if (beforePerM2 === undefined || afterPerM2 === undefined) return null;
  return (
    <ConceptMetricCard
      conceptId={conceptId}
      value={
        <BeforeAfter
          before={formatNumber(beforePerM2)}
          after={formatNumber(afterPerM2)}
        />
      }
      footer={relifeConcepts["energy-intensity"].unit}
    />
  );
}

export function BuildingDrillDownModal({
  opened,
  onClose,
  building,
  result,
  projectLifetime,
}: BuildingDrillDownModalProps) {
  const { renovation } = usePortfolioAdvisorServices();
  const archetype = result?.estimation?.simulated.archetype;
  const renovated = result ? renovatedOf(result) : undefined;
  const baseline = result ? baselineScenarioOf(result) : undefined;
  const fr = result?.financialResults;
  const floorArea = result?.estimation?.simulated.modeledFloorArea;

  const co2Before = baseline?.annualEmissionsTonCo2e;
  const co2After = renovated?.annualEmissionsTonCo2e;
  const embodiedCarbonKg = renovated?.embodiedCarbonKgCo2e;

  const energyReduction = getEnergyReduction(
    result?.estimation?.baseline.thermalNeed,
    renovated?.annualEnergyNeeds,
  );

  const figures = appraisedFigures(fr);
  const cashFlowData = figures?.cashFlowData;
  const availability = resolveSavingsAvailability(renovated, fr);
  const appraised = availability === "appraised";
  const horizonYears = projectLifetime ?? figures?.metadata.project_lifetime;
  const lifetimeCarbonKg = computeLifetimeCarbonKgCo2e({
    embodiedCarbonKgCo2e: embodiedCarbonKg,
    annualOperationalEmissionsTonCo2e: co2After,
    projectLifetimeYears: horizonYears,
  });

  if (!building || !result) {
    return null;
  }

  const isError = result.status === "error";
  const wasAutoMatched = !building.archetypeName && !!archetype;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size={MODAL_WIDTH}
      padding={0}
      withCloseButton={false}
    >
      <Box
        px="lg"
        py="md"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1,
          backgroundColor: "var(--mantine-color-body)",
          borderBottom: "1px solid var(--mantine-color-gray-2)",
        }}
      >
        <Group
          justify="space-between"
          align="flex-start"
          wrap="nowrap"
          gap="md"
        >
          <Stack gap={3} style={{ minWidth: 0 }}>
            <Text fz="lg" fw={700}>
              {building.name}
            </Text>
            <Group gap={6} wrap="wrap">
              <Text size="xs" c="dimmed">
                {archetype ? (
                  formatArchetypeName(archetype.name)
                ) : (
                  <Text span size="xs" c="dimmed" fs="italic">
                    Matched archetype not available
                  </Text>
                )}
              </Text>
              {wasAutoMatched && (
                <Badge color="gray" variant="light" size="xs">
                  Auto-matched
                </Badge>
              )}
              <Text size="xs" c="dimmed">
                · {formatNumber(building.floorArea)} m²
              </Text>
              {result?.estimation && (
                <SimulationLocationBadges
                  location={result.estimation.simulationLocation}
                  size="xs"
                />
              )}
            </Group>
          </Stack>

          <Group gap="lg" wrap="nowrap" align="flex-start">
            {!isError && (
              <>
                <VerdictStat
                  conceptId="npv"
                  value={
                    <ReadingText reading={readMetric(fr?.appraisal, "NPV")} />
                  }
                  color="relife.7"
                />
                <VerdictStat
                  conceptId="payback-period"
                  value={
                    <ReadingText reading={readMetric(fr?.appraisal, "PBP")} />
                  }
                />
              </>
            )}
            <ActionIcon
              variant="subtle"
              color="gray"
              onClick={onClose}
              aria-label="Close building breakdown"
            >
              <IconX size={18} />
            </ActionIcon>
          </Group>
        </Group>
      </Box>

      <Box p="lg">
        <Stack gap="xl">
          {isError ? (
            <ErrorAlert
              title="This building could not be analyzed"
              details={result.error ?? "No reason was reported."}
            />
          ) : (
            <>
              <Stack gap="xs">
                <MetricEyebrow>Energy &amp; carbon impact</MetricEyebrow>
                <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="sm">
                  <ConceptMetricCard
                    conceptId="annual-building-thermal-needs"
                    prefix="Reduction in"
                    value={
                      energyReduction !== undefined
                        ? `${formatDecimal(energyReduction)}%`
                        : "—"
                    }
                  />
                  <EnergyPerSquareMetreCard
                    conceptId="annual-building-thermal-needs"
                    before={result.estimation?.baseline.thermalNeed}
                    after={renovated?.annualEnergyNeeds}
                    floorArea={floorArea}
                  />
                  <EnergyPerSquareMetreCard
                    conceptId="system-energy-consumption"
                    before={baseline?.deliveredTotal}
                    after={renovated?.deliveredTotal}
                    floorArea={floorArea}
                  />
                  <ConceptMetricCard
                    conceptId="operational-co2-emissions"
                    value={
                      co2Before !== undefined && co2After !== undefined ? (
                        <Stack gap={0}>
                          <BeforeAfter
                            before={formatDecimal(co2Before)}
                            after={formatTonnageCo2(co2After, {
                              decimal: true,
                            })}
                          />
                          {co2Before !== co2After ? (
                            <Text
                              fz={11}
                              fw={600}
                              c={co2After < co2Before ? "green" : "red"}
                            >
                              {co2After < co2Before ? "−" : "+"}
                              {formatTonnageCo2(
                                Math.abs(co2After - co2Before),
                                { decimal: true },
                              )}
                              /year
                            </Text>
                          ) : null}
                        </Stack>
                      ) : (
                        "—"
                      )
                    }
                  />
                  <ConceptMetricCard
                    conceptId="embodied-carbon"
                    value={
                      embodiedCarbonKg !== undefined
                        ? formatTonnageCo2(embodiedCarbonKg / KG_PER_TONNE, {
                            decimal: true,
                          })
                        : "—"
                    }
                  />
                  <ConceptMetricCard
                    conceptId="whole-life-carbon"
                    value={
                      lifetimeCarbonKg !== undefined
                        ? formatTonnageCo2(lifetimeCarbonKg / KG_PER_TONNE, {
                            decimal: true,
                          })
                        : "—"
                    }
                  />
                </SimpleGrid>
              </Stack>

              {!appraised && (
                <Alert
                  color={availability === "fully-funded" ? "teal" : "yellow"}
                  variant="light"
                  icon={<IconInfoCircle size={16} />}
                  title={savingsAvailabilityLabel[availability]}
                >
                  {savingsAvailabilityExplanation[availability]}
                </Alert>
              )}

              {result.skippedMeasureIds &&
                result.skippedMeasureIds.length > 0 && (
                  <Group gap="xs">
                    {result.skippedMeasureIds.map((measureId) => (
                      <Badge key={measureId} color="gray" variant="light">
                        {renovation.getMeasure(measureId)?.name ?? measureId}:{" "}
                        {MEASURE_ALREADY_MET_LABEL}
                      </Badge>
                    ))}
                  </Group>
                )}

              {result.measureCosts && (
                <MeasureCostTable
                  rows={result.measureCosts}
                  measureName={(measureId) =>
                    renovation.getMeasure(measureId)?.name ?? measureId
                  }
                />
              )}

              {(result.costSource?.capexFromLookup ||
                result.costSource?.opexFromLookup) && (
                <Alert
                  color="blue"
                  variant="light"
                  icon={<IconInfoCircle size={16} />}
                >
                  {result.costSource.capexFromLookup &&
                  result.costSource.opexFromLookup
                    ? "CAPEX and annual maintenance cost were auto-estimated."
                    : result.costSource.capexFromLookup
                      ? "CAPEX was auto-estimated."
                      : "Annual maintenance cost was auto-estimated."}
                </Alert>
              )}

              <FinancialRiskAnalytics financialResults={fr} />

              {cashFlowData && cashFlowData.years.length > 0 ? (
                <CashFlowChart
                  data={cashFlowData}
                  payback={readMetric(fr?.appraisal, "PBP")}
                  projectLifetime={horizonYears}
                  title="Cash flow timeline"
                />
              ) : appraised ? (
                <Alert
                  color="gray"
                  variant="light"
                  icon={<IconInfoCircle size={16} />}
                >
                  Cash-flow timeline not available for this building.
                </Alert>
              ) : null}
            </>
          )}
        </Stack>
      </Box>
    </Modal>
  );
}
