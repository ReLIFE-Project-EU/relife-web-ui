/**
 * CompareAllTable — every package side by side. One column per package in
 * rank order, after today's home; one row per metric. Clicking a package
 * header opens it in the details below.
 */

import { Group, Table, Tabs, Text, UnstyledButton } from "@mantine/core";
import { IconCalendar, IconChevronDown, IconTable } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { ConceptExplainer } from "../../../../components/shared/ConceptExplainer";
import { ReadingText } from "../../../../components/shared/ReadingText";
import {
  compactConceptLabel,
  relifeConcepts,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import { readMetric } from "../../../../services/appraisalReadout";
import {
  appraisedFigures,
  savingsAvailabilityLabel,
  skipReasonAvailability,
} from "../../../../services/savingsState";
import type { BreakEvenEstimate } from "../../../../types/renovation";
import type {
  FinancialResults,
  MCDARankingResult,
  RenovationScenario,
  ScenarioId,
} from "../../context/types";
import {
  formatCarbonTonnes,
  formatCount,
  formatCurrency,
  formatDecimal,
  formatHealthyLifeDays,
  formatHealthyLifeDaysSaved,
  formatLifetimeCarbon,
  formatNumber,
  formatPercent,
  toHealthyLifeDays,
} from "../../utils/formatters";
import { EnergyCostChart, type EnergyCostChartProps } from "./EnergyCostChart";
import classes from "./ResultsLayout.module.css";
import { ColorDot } from "../../../../components/shared/ResultAtoms";
import { gainLossColor, getScenarioColor } from "../../utils/colorUtils";

const PERCENT_PER_RATIO = 100;
const EMPTY = "—";

interface CompareAllTableProps extends EnergyCostChartProps {
  financialResults: Record<ScenarioId, FinancialResults>;
  /** Given in the break-even analysis, which has no ranking or appraisal. */
  breakEvenEstimates?: Record<ScenarioId, BreakEvenEstimate>;
  projectLifetime: number;
  ranking: MCDARankingResult[] | null;
  onSelectScenario: (scenarioId: ScenarioId) => void;
}

interface MetricRow {
  conceptId: ConceptId;
  /** Cells are bare numbers, so the row label carries the unit. */
  withUnit?: boolean;
  today?: ReactNode;
  cell: (scenario: RenovationScenario) => ReactNode;
}

export function CompareAllTable({
  financialResults,
  breakEvenEstimates,
  projectLifetime,
  ranking,
  onSelectScenario,
  ...costProps
}: CompareAllTableProps) {
  const { current, rankedScenarios } = costProps;
  const [view, setView] = useState("overview");
  const showAll = view === "all";
  const winnerId = ranking?.[0]?.scenarioId ?? null;
  const scoreById = new Map(
    (ranking ?? []).map((entry) => [entry.scenarioId, entry.score]),
  );
  const reading = (
    scenario: RenovationScenario,
    metric: "NPV" | "PBP" | "MonthlyAvgSavings",
  ) => (
    <ReadingText
      reading={readMetric(financialResults[scenario.id]?.appraisal, metric)}
    />
  );

  const maintenance: MetricRow = {
    conceptId: "annual-maintenance-cost",
    cell: (scenario) => {
      const estimate = breakEvenEstimates?.[scenario.id];
      return estimate ? formatCurrency(estimate.annualMaintenanceCost) : EMPTY;
    },
  };

  const rankingScore: MetricRow = {
    conceptId: "ranking-score",
    cell: (scenario) => {
      const score = scoreById.get(scenario.id);
      return score === undefined
        ? EMPTY
        : formatPercent(score * PERCENT_PER_RATIO);
    },
  };

  const sharedRows: MetricRow[] = [
    {
      conceptId: "break-even-investment",
      cell: (scenario) => {
        const estimate = breakEvenEstimates?.[scenario.id];
        if (estimate?.kind === "skipped") {
          return savingsAvailabilityLabel[
            skipReasonAvailability(estimate.reason)
          ];
        }
        const investment = breakEvenEstimates
          ? estimate?.investment
          : appraisedFigures(financialResults[scenario.id])
              ?.breakEvenInvestment;
        return investment ? formatCurrency(investment.P50) : EMPTY;
      },
    },
    {
      conceptId: "annual-building-thermal-needs",
      withUnit: true,
      today: current ? formatNumber(current.annualEnergyNeeds) : EMPTY,
      cell: (scenario) => formatNumber(scenario.annualEnergyNeeds),
    },
    {
      conceptId: "operational-co2-emissions",
      withUnit: true,
      today:
        current?.annualEmissionsTonCo2e !== undefined
          ? formatDecimal(current.annualEmissionsTonCo2e)
          : EMPTY,
      cell: (scenario) =>
        scenario.annualEmissionsTonCo2e !== undefined
          ? formatDecimal(scenario.annualEmissionsTonCo2e)
          : EMPTY,
    },
  ];

  const carbonAndHealth: MetricRow[] = [
    {
      conceptId: "whole-life-carbon",
      withUnit: true,
      today: formatLifetimeCarbon(current, projectLifetime),
      cell: (scenario) => formatLifetimeCarbon(scenario, projectLifetime),
    },
    {
      conceptId: "embodied-carbon",
      withUnit: true,
      cell: (scenario) => formatCarbonTonnes(scenario.embodiedCarbonKgCo2e),
    },
    {
      conceptId: "thermal-health-impact",
      today: formatHealthyLifeDays(
        toHealthyLifeDays(current?.annualThermalDalyPerPerson),
      ),
      cell: (scenario) =>
        formatHealthyLifeDaysSaved(
          toHealthyLifeDays(scenario.avoidedThermalDalyPerPerson),
        ),
    },
  ];

  const appraisalRows: MetricRow[] = [
    {
      conceptId: "investment",
      cell: (scenario) => {
        const capex = financialResults[scenario.id]?.capitalExpenditure;
        return capex === undefined ? EMPTY : formatCurrency(capex);
      },
    },
    {
      conceptId: "payback-period",
      cell: (scenario) => reading(scenario, "PBP"),
    },
    {
      conceptId: "monthly-cash-benefit",
      cell: (scenario) => reading(scenario, "MonthlyAvgSavings"),
    },
    {
      conceptId: "npv",
      cell: (scenario) => (
        <Text
          span
          inherit
          c={gainLossColor(
            appraisedFigures(financialResults[scenario.id])?.pointForecasts.NPV,
          )}
        >
          {reading(scenario, "NPV")}
        </Text>
      ),
    },
  ];

  const overview = breakEvenEstimates
    ? [maintenance, ...sharedRows]
    : appraisalRows;
  const additional = breakEvenEstimates
    ? carbonAndHealth
    : [...sharedRows, ...carbonAndHealth, rankingScore];
  const rows = showAll ? [...overview, ...additional] : overview;

  return (
    <Tabs value={view} onChange={(value) => value && setView(value)}>
      <div className={classes.panelHead}>
        <IconTable size={18} />
        <h3>Compare all packages</h3>
        <Tabs.List aria-label="Comparison detail">
          <Tabs.Tab value="overview">Overview</Tabs.Tab>
          <Tabs.Tab value="all">All metrics</Tabs.Tab>
        </Tabs.List>
      </div>
      <Tabs.Panel value={view} className={classes.compareScroll}>
        <Table
          className={classes.compare}
          layout="fixed"
          verticalSpacing="sm"
          tabularNums
          style={{ "--columns": rankedScenarios.length + 1 }}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>
                <Group gap="xs" c="dimmed" fw={400} fz="sm">
                  <IconCalendar size={15} />
                  {projectLifetime}-year analysis
                </Group>
              </Table.Th>
              <Table.Th scope="col">
                <ColorDot color={getScenarioColor("current")} /> Today
                <Text size="xs" c="dimmed">
                  No renovation
                </Text>
              </Table.Th>
              {rankedScenarios.map((scenario) => (
                <Table.Th key={scenario.id} scope="col">
                  <UnstyledButton
                    fz="inherit"
                    fw="inherit"
                    onClick={() => onSelectScenario(scenario.id)}
                  >
                    <ColorDot color={getScenarioColor(scenario.id)} />{" "}
                    {scenario.label}
                    {scenario.id === winnerId ? " #1" : ""}
                    <Text component="span" size="xs" c="dimmed" display="block">
                      {formatCount(scenario.measures.length, "measure")}{" "}
                      <IconChevronDown size={12} />
                    </Text>
                  </UnstyledButton>
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            <EnergyCostChart {...costProps} />
            {rows.map((row) => (
              <Table.Tr key={row.conceptId}>
                <Table.Th scope="row">
                  {compactConceptLabel(row.conceptId)}{" "}
                  <ConceptExplainer conceptId={row.conceptId} />
                  {row.withUnit && (
                    <Text size="xs" c="dimmed">
                      {relifeConcepts[row.conceptId].unit}
                    </Text>
                  )}
                </Table.Th>
                <Table.Td c="dimmed">{row.today ?? EMPTY}</Table.Td>
                {rankedScenarios.map((scenario) => (
                  <Table.Td key={scenario.id}>{row.cell(scenario)}</Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Tabs.Panel>
    </Tabs>
  );
}
