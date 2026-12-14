/**
 * PortfolioSummaryStrip
 * A sticky strip rendered under the Stepper that surfaces portfolio context
 * (count, area, CAPEX, project lifetime, status) across every wizard step.
 *
 * Reads only existing state — no new reducer fields, no new API calls.
 */

import { Badge, Text } from "@mantine/core";
import { useMemo } from "react";
import {
  FundingSummary,
  SummaryStrip,
  SummaryStripCell,
} from "../../../components/shared";
import { formatCurrency, formatNumber } from "../../../utils/formatters";
import type { PortfolioAdvisorState } from "../context/types";

interface PortfolioSummaryStripProps {
  state: PortfolioAdvisorState;
}

export function PortfolioSummaryStrip({ state }: PortfolioSummaryStripProps) {
  const buildings = state.buildings;
  const totals = useMemo(() => {
    const totalArea = buildings.reduce((s, b) => s + (b.floorArea || 0), 0);
    // Sum only the buildings whose CAPEX is known up front (per-building value
    // or global override). Buildings with neither are auto-estimated during
    // analysis, so their cost is unknown here — flag that instead of adding €0.
    let totalCapex = 0;
    let hasAutoEstimated = false;
    for (const b of buildings) {
      const capex =
        typeof b.estimatedCapex === "number"
          ? b.estimatedCapex
          : state.renovation.estimatedCapex;
      if (capex == null) {
        hasAutoEstimated = true;
      } else {
        totalCapex += capex;
      }
    }
    return { totalArea, totalCapex, hasAutoEstimated };
  }, [buildings, state.renovation.estimatedCapex]);

  const resultsCount = Object.keys(state.buildingResults).length;
  const status = (() => {
    if (resultsCount > 0) {
      return { label: "Complete", color: "green" };
    }
    if (state.currentStep > 0) {
      return { label: "In progress", color: "yellow" };
    }
    return { label: "Not started", color: "gray" };
  })();

  return (
    <SummaryStrip>
      <SummaryStripCell label="Buildings">
        {buildings.length > 0 ? (
          formatNumber(buildings.length)
        ) : (
          <Text c="dimmed" span>
            —
          </Text>
        )}
      </SummaryStripCell>
      <SummaryStripCell label="Floor area">
        {totals.totalArea > 0 ? (
          <>
            {formatNumber(totals.totalArea)}
            <Text component="span" size="xs" c="dimmed" ml={4}>
              m²
            </Text>
          </>
        ) : (
          <Text c="dimmed" span>
            —
          </Text>
        )}
      </SummaryStripCell>
      <SummaryStripCell label="CAPEX">
        {totals.totalCapex > 0 ? (
          <>
            {formatCurrency(totals.totalCapex)}
            {totals.hasAutoEstimated && (
              <Text component="span" size="xs" c="dimmed" ml={4}>
                + auto-estimated
              </Text>
            )}
          </>
        ) : totals.hasAutoEstimated && buildings.length > 0 ? (
          <Text c="dimmed" span>
            Auto-estimated
          </Text>
        ) : (
          <Text c="dimmed" span>
            —
          </Text>
        )}
      </SummaryStripCell>
      <SummaryStripCell label="Project lifetime">
        {state.projectLifetime}
        <Text component="span" size="xs" c="dimmed" ml={4}>
          years
        </Text>
      </SummaryStripCell>
      <SummaryStripCell label="Financing">
        <FundingSummary funding={state.funding} />
      </SummaryStripCell>
      {!state.isEvaluating && (
        <SummaryStripCell label="Status">
          <Badge color={status.color} variant="light">
            {status.label}
          </Badge>
        </SummaryStripCell>
      )}
    </SummaryStrip>
  );
}
