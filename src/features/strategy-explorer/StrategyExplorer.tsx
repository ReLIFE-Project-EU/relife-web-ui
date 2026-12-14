import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Container,
  Group,
  Stack,
  Stepper,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconBuildingCommunity,
  IconChartAreaLine,
  IconChartBar,
  IconInfoCircle,
  IconPresentation,
  IconRefresh,
} from "@tabler/icons-react";
import { useRef } from "react";
import { AnalysisProgress } from "../../components/AnalysisProgress";
import {
  ServiceOutageAlert,
  SummaryStrip,
  SummaryStripCell,
} from "../../components/shared";
import { relifeConcepts } from "../../constants/relifeConcepts";
import {
  useGlobalLoadingState,
  useSyncGlobalLoading,
} from "../../contexts/global-loading";
import { useWizardStepScroll } from "../../hooks/useWizardStepScroll";
import { formatCurrency, formatNumber } from "../../utils/formatters";
import { StrategyExplorerProvider } from "./context";
import { useRSEPublishedCacheVersion } from "./hooks/useRSEPublishedCacheVersion";
import {
  useCurrentStep,
  useStrategyExplorer,
} from "./hooks/useStrategyExplorer";
import { GoalStep } from "./components/GoalStep";
import { PackagesStep } from "./components/PackagesStep";
import { PortfolioStep } from "./components/PortfolioStep";
import { ResultsStep } from "./components/ResultsStep";

/** Scroll margin used by both the scroll anchor and the sticky summary strip. */
const WIZARD_TOP_SCROLL_MARGIN = 96;

// ─────────────────────────────────────────────────────────────────────────────
// Summary Strip
// ─────────────────────────────────────────────────────────────────────────────

function StrategySummaryStrip() {
  const { state } = useStrategyExplorer();
  const portfolio = state.portfolio;
  const goal = state.goal;
  const packages = state.packageIds;

  const totalBuildings = portfolio.selections.reduce(
    (sum, s) => sum + s.buildingCount,
    0,
  );

  const goalLabel = (() => {
    if (!goal) return "Not selected";
    switch (goal.kind) {
      case "financial":
        return goal.maxBudgetEur > 0
          ? `Financial (≤ ${formatCurrency(goal.maxBudgetEur)})`
          : "Financial";
      case "energy":
        return "Energy efficiency";
      case "emission":
        return "Emission reduction";
    }
  })();

  const status = (() => {
    if (state.workflowResult) {
      return { label: "Complete", color: "green" };
    }
    if (state.currentStep > 0) {
      return { label: "In progress", color: "yellow" };
    }
    return { label: "Not started", color: "gray" };
  })();

  return (
    <SummaryStrip>
      <SummaryStripCell label={relifeConcepts["modeled-property"].label}>
        {totalBuildings > 0 ? (
          formatNumber(totalBuildings)
        ) : (
          <Text c="dimmed" span>
            —
          </Text>
        )}
      </SummaryStripCell>
      <SummaryStripCell label="Archetypes">
        {portfolio.selections.length > 0 ? (
          portfolio.selections.length
        ) : (
          <Text c="dimmed" span>
            —
          </Text>
        )}
      </SummaryStripCell>
      <SummaryStripCell label="Packages">{packages.length}</SummaryStripCell>
      <SummaryStripCell label="Goal">{goalLabel}</SummaryStripCell>
      {!state.isRunningWorkflow && (
        <SummaryStripCell label="Status">
          <Badge color={status.color} variant="light">
            {status.label}
          </Badge>
        </SummaryStripCell>
      )}
    </SummaryStrip>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Wizard
// ─────────────────────────────────────────────────────────────────────────────

function StrategyExplorerWizard() {
  const { state, dispatch } = useStrategyExplorer();
  const topRef = useRef<HTMLDivElement | null>(null);
  const { isLoading } = useGlobalLoadingState();
  const currentStep = useCurrentStep();
  const publishedCache = useRSEPublishedCacheVersion();

  useSyncGlobalLoading(state.isRunningWorkflow, "StrategyExplorer.workflow");
  useWizardStepScroll(currentStep, topRef);

  const handleStepClick = (step: number) => {
    if (!isLoading && step <= state.currentStep) {
      dispatch({ type: "SET_STEP", step: step as 0 | 1 | 2 | 3 });
    }
  };

  const handleReset = () => {
    dispatch({ type: "RESET" });
  };

  const canAccessStep = (step: number): boolean => {
    switch (step) {
      case 0:
        return true;
      case 1:
        return state.portfolio.selections.length > 0;
      case 2:
        return state.goal !== null;
      case 3:
        return state.workflowResult !== null;
      default:
        return false;
    }
  };

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        <Group justify="space-between" align="flex-start">
          <Box style={{ minWidth: 0, maxWidth: "100%" }}>
            <Group gap="xs" align="center" wrap="nowrap">
              <Title order={1}>Renovation Strategy Explorer</Title>
              {publishedCache.status !== "loading" && (
                <Tooltip
                  label={
                    publishedCache.status === "ready"
                      ? `Results version ${publishedCache.cacheVersion}`
                      : "No published results version"
                  }
                  events={{ hover: true, focus: true, touch: true }}
                >
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label="Results version"
                  >
                    <IconInfoCircle size={18} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
          </Box>

          {state.currentStep > 0 && (
            <Button
              variant="subtle"
              color="gray"
              leftSection={<IconRefresh size={16} />}
              onClick={handleReset}
              size="sm"
              disabled={isLoading}
            >
              Start over
            </Button>
          )}
        </Group>

        <ServiceOutageAlert needs={["financial"]} />
        <Box
          ref={topRef}
          aria-hidden
          mt="calc(var(--mantine-spacing-xl) * -1)"
          style={{ scrollMarginTop: WIZARD_TOP_SCROLL_MARGIN }}
        />

        <StrategySummaryStrip />

        <AnalysisProgress>
          <Stepper
            active={currentStep}
            onStepClick={handleStepClick}
            allowNextStepsSelect={false}
          >
            <Stepper.Step
              label="Portfolio"
              icon={<IconBuildingCommunity size={18} />}
              color={canAccessStep(0) ? "relife" : "gray"}
            >
              {currentStep === 0 && <PortfolioStep />}
            </Stepper.Step>

            <Stepper.Step
              label="Goal"
              icon={<IconChartAreaLine size={18} />}
              color={canAccessStep(1) ? "relife" : "gray"}
            >
              {currentStep === 1 && <GoalStep />}
            </Stepper.Step>

            <Stepper.Step
              label="Packages"
              icon={<IconPresentation size={18} />}
              loading={state.isRunningWorkflow}
              color={canAccessStep(2) ? "relife" : "gray"}
            >
              {currentStep === 2 && <PackagesStep />}
            </Stepper.Step>

            <Stepper.Step
              label="Results"
              icon={<IconChartBar size={18} />}
              color={canAccessStep(3) ? "relife" : "gray"}
            >
              {currentStep === 3 && <ResultsStep />}
            </Stepper.Step>
          </Stepper>
        </AnalysisProgress>
      </Stack>
    </Container>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Public export
// ─────────────────────────────────────────────────────────────────────────────

export function StrategyExplorer() {
  return (
    <StrategyExplorerProvider>
      <StrategyExplorerWizard />
    </StrategyExplorerProvider>
  );
}
