import { Box, Button, Group, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { CashFlowChart as AnnualCashFlows } from "../../../../components/shared/CashFlowChart";
import { ReadingText } from "../../../../components/shared/ReadingText";
import { relifeConcepts } from "../../../../constants/relifeConcepts";
import type { Reading } from "../../../../services/appraisalReadout";
import type { AppraisedPackage } from "../../../../types/renovation";
import { formatYears } from "../../utils/formatters";
import classes from "./ResultsLayout.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";

interface CashFlowChartProps {
  appraised: AppraisedPackage;
  payback: Reading;
  scenarioLabel: string;
}

export function CashFlowChart({
  appraised,
  payback,
  scenarioLabel,
}: CashFlowChartProps) {
  const projectLifetime = appraised.metadata.project_lifetime;
  const [expanded, { toggle }] = useDisclosure();
  const Chevron = expanded ? IconChevronUp : IconChevronDown;
  const position =
    payback.kind === "value"
      ? `${(payback.value / projectLifetime) * 100}%`
      : undefined;

  return (
    <Box
      mt="md"
      style={{ "--payback": payback.kind === "immediate" ? "0%" : position }}
    >
      <Group justify="space-between" gap="xs">
        <h3 className={shared.deepHeading}>Cash flow timeline</h3>
        <Text size="xs" c="dimmed">
          {formatYears(projectLifetime)}
        </Text>
      </Group>
      <Text
        size="sm"
        fw={600}
        ta="center"
        className={position ? classes.paybackLabel : undefined}
      >
        {position
          ? "Payback in"
          : `${relifeConcepts["payback-period"].label} ·`}{" "}
        <ReadingText reading={payback} />
      </Text>
      <div className={classes.timeline} aria-hidden>
        {position && <span />}
      </div>
      <Group justify="space-between" fz="xs">
        <span>Year 0</span>
        <span>Year {projectLifetime}</span>
      </Group>
      {appraised.cashFlowData && (
        <>
          <Button
            variant="subtle"
            color="gray"
            c="gray.8"
            size="compact-sm"
            my="xs"
            aria-expanded={expanded}
            onClick={toggle}
            rightSection={<Chevron size={15} />}
          >
            {expanded ? "Hide" : "Show"} annual cash flows
          </Button>
          {expanded && (
            <AnnualCashFlows
              title="Annual cash flows"
              data={appraised.cashFlowData}
              payback={payback}
              projectLifetime={projectLifetime}
              scenarioLabel={scenarioLabel}
            />
          )}
        </>
      )}
    </Box>
  );
}
