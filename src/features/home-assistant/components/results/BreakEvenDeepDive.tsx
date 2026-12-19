/** Financials of the HRA deep-dive panel in the break-even analysis. */

import { ConceptMetricCard } from "../../../../components/shared";
import {
  savingsAvailabilityLabel,
  skipReasonAvailability,
} from "../../../../services/savingsState";
import type { BreakEvenEstimate } from "../../../../types/renovation";
import { formatCurrency, formatYears } from "../../utils/formatters";
import { BreakEvenDetail } from "./BreakEvenDetail";
import classes from "./ResultsLayout.module.css";

export function BreakEvenDeepDive({
  estimate,
  projectLifetime,
}: {
  estimate: BreakEvenEstimate;
  projectLifetime: number;
}) {
  return (
    <div>
      <div className={classes.finGrid}>
        <ConceptMetricCard
          conceptId="break-even-investment"
          value={
            estimate.kind === "estimated"
              ? formatCurrency(estimate.investment.P50)
              : savingsAvailabilityLabel[
                  skipReasonAvailability(estimate.reason)
                ]
          }
        />
        <ConceptMetricCard
          conceptId="annual-maintenance-cost"
          value={formatCurrency(estimate.annualMaintenanceCost)}
        />
        <ConceptMetricCard
          conceptId="project-lifetime"
          value={formatYears(
            estimate.kind === "estimated"
              ? estimate.projectLifetime
              : projectLifetime,
          )}
        />
      </div>
      {estimate.kind === "estimated" && (
        <BreakEvenDetail
          breakEven={estimate.investment}
          lifetimeYears={estimate.projectLifetime}
        />
      )}
    </div>
  );
}
