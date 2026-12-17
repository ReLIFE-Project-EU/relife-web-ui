/** Financials of the HRA deep-dive panel in the break-even analysis. */

import { ConceptMetricCard } from "../../../../components/shared";
import {
  savingsAvailabilityLabel,
  skipReasonAvailability,
} from "../../../../services/savingsState";
import type { BreakEvenEstimate } from "../../../../types/renovation";
import { formatCurrency } from "../../utils/formatters";
import { BreakEvenDetail } from "./BreakEvenDetail";
import classes from "./ResultsLayout.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";

export function BreakEvenDeepDive({
  estimate,
}: {
  estimate: BreakEvenEstimate;
}) {
  return (
    <div>
      <h3 className={shared.deepHeading}>Financials</h3>

      <div className={`${shared.tileGrid} ${classes.block}`}>
        {estimate.kind === "estimated" ? (
          <ConceptMetricCard
            conceptId="break-even-investment"
            value={formatCurrency(estimate.investment.P50)}
            footer={
              <BreakEvenDetail
                breakEven={estimate.investment}
                lifetimeYears={estimate.projectLifetime}
              />
            }
          />
        ) : (
          <ConceptMetricCard
            conceptId="break-even-investment"
            value={
              savingsAvailabilityLabel[skipReasonAvailability(estimate.reason)]
            }
          />
        )}
        <ConceptMetricCard
          conceptId="annual-maintenance-cost"
          value={formatCurrency(estimate.annualMaintenanceCost)}
        />
      </div>
    </div>
  );
}
