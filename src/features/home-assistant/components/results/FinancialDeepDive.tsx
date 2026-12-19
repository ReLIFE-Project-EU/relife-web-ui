/**
 * Shows the funding summary, the headline financial metrics, the success
 * probability gauge, and a row of secondary IRR / ROI / DPP indicators.
 */

import { Alert, Group, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import {
  ConceptExplainer,
  ConceptMetricCard,
  FundingSummary,
  RangeIndicator,
  ReadingText,
} from "../../../../components/shared";
import { relifeConcepts } from "../../../../constants/relifeConcepts";
import type { AppraisedPackage } from "../../../../types/renovation";
import {
  readMetric,
  readRange,
  type MetricRange,
} from "../../../../services/appraisalReadout";
import {
  appraisedFigures,
  resolveSavingsAvailability,
  savingsAvailabilityExplanation,
  savingsAvailabilityLabel,
} from "../../../../services/savingsState";
import type {
  FinancialResults,
  FundingOptions,
  RenovationScenario,
} from "../../context/types";
import { formatCurrency } from "../../utils/formatters";
import { BreakEvenDetail } from "./BreakEvenDetail";
import { CashFlowChart } from "./CashFlowChart";
import { RiskGauge } from "./RiskGauge";
import classes from "./ResultsLayout.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";

interface FinancialDeepDiveProps {
  selected: RenovationScenario;
  result: FinancialResults | undefined;
  funding: FundingOptions;
}

export function FinancialDeepDive({
  selected,
  result,
  funding,
}: FinancialDeepDiveProps) {
  const appraised = appraisedFigures(result);
  const payback = readMetric(appraised, "PBP");
  const availability = resolveSavingsAvailability(selected, result);

  return (
    <div>
      <Group justify="space-between" gap="xs">
        <h3 className={shared.deepHeading}>Financials</h3>
        <FundingSummary funding={funding} />
      </Group>

      {!result ? (
        <div className={`${classes.empty} ${classes.block}`}>
          <div className={classes.emptyTitle}>
            Financial results unavailable
          </div>
          <Text size="sm">No details available for {selected.label}.</Text>
        </div>
      ) : (
        <>
          <div className={classes.finGrid}>
            <ConceptMetricCard
              conceptId="investment"
              value={formatCurrency(result.capitalExpenditure)}
            />
            {appraised?.breakEvenInvestment ? (
              <ConceptMetricCard
                conceptId="break-even-investment"
                value={formatCurrency(appraised.breakEvenInvestment.P50)}
                footer={
                  <BreakEvenDetail
                    breakEven={appraised.breakEvenInvestment}
                    // Break-even investment = investment + NPV.
                    gap={appraised.pointForecasts.NPV}
                    lifetimeYears={appraised.metadata.project_lifetime}
                  />
                }
              />
            ) : null}
            {appraised && (
              <ConceptMetricCard
                conceptId="npv"
                value={<ReadingText reading={readMetric(appraised, "NPV")} />}
                footer={<Range range={readRange(appraised, "NPV")} />}
              />
            )}
            {appraised?.pointForecasts.MonthlyAvgSavings !== undefined ? (
              <ConceptMetricCard
                conceptId="monthly-cash-benefit"
                value={
                  <ReadingText
                    reading={readMetric(appraised, "MonthlyAvgSavings")}
                  />
                }
              />
            ) : null}
            {appraised && (
              <ConceptMetricCard
                conceptId="payback-period"
                value={<ReadingText reading={payback} />}
                footer={<Range range={readRange(appraised, "PBP")} />}
              />
            )}
            {appraised?.pointForecasts.SuccessRate !== undefined ? (
              <RiskGauge successRate={appraised.pointForecasts.SuccessRate} />
            ) : null}
          </div>

          {appraised ? (
            <>
              <SecondaryMetrics appraised={appraised} />
              <CashFlowChart
                appraised={appraised}
                payback={payback}
                scenarioLabel={selected.label}
              />
            </>
          ) : (
            <Alert
              mt="md"
              color={availability === "fully-funded" ? "teal" : "yellow"}
              variant="light"
              icon={<IconInfoCircle size={16} />}
              title={savingsAvailabilityLabel[availability]}
            >
              {savingsAvailabilityExplanation[availability]}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}

const SECONDARY_METRICS = [
  { metric: "IRR", conceptId: "irr" },
  { metric: "ROI", conceptId: "roi" },
  { metric: "DPP", conceptId: "discounted-payback-period" },
] as const;

function SecondaryMetrics({ appraised }: { appraised: AppraisedPackage }) {
  return (
    <div className={`${classes.finGrid} ${classes.finExtras}`}>
      {SECONDARY_METRICS.map(({ metric, conceptId }) => (
        <span key={metric}>
          {relifeConcepts[conceptId].label}{" "}
          <ConceptExplainer conceptId={conceptId} />{" "}
          <b>
            <ReadingText reading={readMetric(appraised, metric)} />
          </b>
        </span>
      ))}
    </div>
  );
}

function Range({ range }: { range: MetricRange | undefined }) {
  if (!range) return null;
  return (
    <RangeIndicator
      min={range.low}
      median={range.median}
      max={range.high}
      formatter={range.format}
      color="gray"
      size="sm"
    />
  );
}
