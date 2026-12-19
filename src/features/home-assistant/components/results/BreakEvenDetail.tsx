import { Text } from "@mantine/core";
import { relifeConcepts } from "../../../../constants/relifeConcepts";
import type { PercentileData } from "../../context/types";
import { formatCurrency, formatYears } from "../../utils/formatters";

interface BreakEvenDetailProps {
  breakEven: PercentileData;
  lifetimeYears: number;
  /** Median break-even investment minus the investment, EUR; none without one. */
  gap?: number;
}

/** The simulated range and, given an investment, how it compares with the median. */
export function BreakEvenDetail({
  breakEven,
  lifetimeYears,
  gap,
}: BreakEvenDetailProps) {
  return (
    <Text size="xs" c="dimmed">
      {gap === undefined && "Estimated break-even range of "}
      {formatCurrency(breakEven.P10)} to {formatCurrency(breakEven.P90)} over{" "}
      {formatYears(lifetimeYears)}
      {gap !== undefined && (
        <>
          <br />
          {relifeConcepts.investment.label} is {formatCurrency(Math.abs(gap))}{" "}
          {gap >= 0 ? "below" : "above"}
        </>
      )}
    </Text>
  );
}
