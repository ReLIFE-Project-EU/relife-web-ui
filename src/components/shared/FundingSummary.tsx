/**
 * Compact summary of the financing choice applied to a set of results:
 * the financing type, plus the subsidy when one was set.
 *
 * Extracted from the HRA results panel so PRA can show the same summary.
 */

import { Text } from "@mantine/core";
import { relifeConcepts } from "../../constants/relifeConcepts";
import type { FundingOptions } from "../../types/renovation";
import { formatCurrency, formatPercent } from "../../utils/formatters";

interface FundingSummaryProps {
  funding: FundingOptions;
}

export function FundingSummary({ funding }: FundingSummaryProps) {
  const parts: string[] = [
    funding.financingType === "loan"
      ? relifeConcepts["renovation-loan"].label
      : relifeConcepts["own-funds"].label,
  ];

  const { incentives } = funding;
  if (incentives.mode === "percentage" && incentives.upfrontPercentage > 0) {
    parts.push(`${formatPercent(incentives.upfrontPercentage)} subsidy`);
  } else if (incentives.mode === "amount" && incentives.upfrontAmount > 0) {
    parts.push(`${formatCurrency(incentives.upfrontAmount)} subsidy`);
  }

  return (
    <Text size="sm" fw={600}>
      {parts.join(" + ")}
    </Text>
  );
}
