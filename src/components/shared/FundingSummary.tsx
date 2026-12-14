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
import { ConceptExplainer } from "./ConceptExplainer";

interface FundingSummaryProps {
  funding: FundingOptions;
}

export function FundingSummary({ funding }: FundingSummaryProps) {
  const financing =
    funding.financingType === "loan" ? "renovation-loan" : "own-funds";
  const { incentives } = funding;
  let subsidy: string | undefined;
  if (incentives.mode === "percentage" && incentives.upfrontPercentage > 0) {
    subsidy = formatPercent(incentives.upfrontPercentage);
  } else if (incentives.mode === "amount" && incentives.upfrontAmount > 0) {
    subsidy = formatCurrency(incentives.upfrontAmount);
  }

  return (
    <Text size="sm" fw={600}>
      <ConceptExplainer conceptId={financing}>
        <span>{relifeConcepts[financing].label}</span>
      </ConceptExplainer>
      {subsidy && (
        <ConceptExplainer conceptId="upfront-subsidy">
          <span>
            {" "}
            + {subsidy} {relifeConcepts["upfront-subsidy"].label.toLowerCase()}
          </span>
        </ConceptExplainer>
      )}
    </Text>
  );
}
