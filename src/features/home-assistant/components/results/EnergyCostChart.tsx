/** Heating and cooling at the same tariffs used by the financial assessment. */
import { Table, Text } from "@mantine/core";
import { ConceptLabel } from "../../../../components/shared/ConceptLabel";
import { computeCarrierAnnualCostEur } from "../../../../services/carrierSavingsService";
import type { RenovationScenario } from "../../context/types";
import { gainLossColor, getScenarioColor } from "../../utils/colorUtils";
import {
  calculatePercentChange,
  formatApproxCurrency,
  formatNumber,
} from "../../utils/formatters";
import classes from "./ResultsLayout.module.css";

const DOT_COUNT = 100;
const DOT_ROWS = 5;

export interface EnergyCostChartProps {
  current: RenovationScenario | undefined;
  /** Packages in rank order. */
  rankedScenarios: RenovationScenario[];
  /** User-adjustable gas tariff from HRA state. */
  gasTariffEurPerKwh: number | null;
  electricityTariffEurPerKwh: number | null;
}

export function EnergyCostChart({
  current,
  rankedScenarios,
  gasTariffEurPerKwh,
  electricityTariffEurPerKwh,
}: EnergyCostChartProps) {
  const tariffs =
    gasTariffEurPerKwh !== null && electricityTariffEurPerKwh !== null
      ? {
          gasTariffEurPerKwh,
          electricityReferencePriceEurPerKwh: electricityTariffEurPerKwh,
        }
      : null;

  // Keep the column even when a package cannot be priced.
  const costs = [current, ...rankedScenarios].map((scenario) => ({
    id: scenario?.id ?? "current",
    cost:
      scenario?.carrierBreakdown && tariffs
        ? computeCarrierAnnualCostEur(scenario.carrierBreakdown, tariffs)
        : undefined,
  }));
  const today = costs[0].cost;
  const highest = Math.max(...costs.map(({ cost }) => cost ?? 0));

  return (
    <Table.Tr className={classes.costRow}>
      <Table.Th scope="row">
        <ConceptLabel conceptId="annual-running-cost" withUnit={false} />
        <Text size="xs" c="dimmed">
          Space heating and cooling
        </Text>
        {highest > 0 && (
          <Text size="xs" c="dimmed" mt="md" className={classes.dotKey}>
            1 dot = 1% of the highest cost
          </Text>
        )}
      </Table.Th>
      {costs.map(({ id, cost }) => {
        if (cost === undefined) {
          return (
            <Table.Td key={id} c="dimmed" fw={400}>
              Unavailable
            </Table.Td>
          );
        }
        const change =
          today !== undefined && today > 0
            ? Math.round(calculatePercentChange(today, cost))
            : undefined;
        const filled =
          highest > 0 ? Math.round((cost / highest) * DOT_COUNT) : 0;
        return (
          <Table.Td key={id} c={id === "current" ? "dimmed" : undefined}>
            <strong className={classes.cost}>
              {formatApproxCurrency(cost)}
            </strong>
            <Text
              size="xs"
              fw={500}
              c={change ? gainLossColor(-change) : "dimmed"}
            >
              {id === "current"
                ? "Current cost"
                : change !== undefined &&
                  (change === 0
                    ? "Similar cost"
                    : `${formatNumber(Math.abs(change))}% ${change < 0 ? "less" : "more"}`)}
            </Text>
            {highest > 0 && (
              <svg
                className={classes.dots}
                viewBox="0 0 200 50"
                color={`var(--mantine-color-${getScenarioColor(id)}-6)`}
                aria-hidden="true"
              >
                {Array.from({ length: DOT_COUNT }, (_, i) => (
                  <circle
                    key={i}
                    cx={5 + 10 * Math.floor(i / DOT_ROWS)}
                    cy={5 + 10 * (i % DOT_ROWS)}
                    r="3.6"
                    fill={
                      i < filled
                        ? "currentColor"
                        : "var(--mantine-color-gray-2)"
                    }
                  />
                ))}
              </svg>
            )}
          </Table.Td>
        );
      })}
    </Table.Tr>
  );
}
