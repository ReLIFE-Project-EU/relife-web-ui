import { useState } from "react";
import {
  Box,
  Card,
  Group,
  NumberInput,
  Radio,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconBolt, IconCash, IconLeaf } from "@tabler/icons-react";
import { StepNavigation } from "../../../components/shared/StepNavigation";
import { browserNumberSeparators } from "../../../utils/formatters";
import { useStrategyExplorer } from "../hooks/useStrategyExplorer";
import type { RSERenovationGoal } from "../types";
import classes from "./StrategySteps.module.css";

const GOAL_OPTIONS: Array<{
  kind: RSERenovationGoal["kind"];
  label: string;
  description: string;
  icon: typeof IconCash;
}> = [
  {
    kind: "financial",
    label: "Financial",
    description: "Maximize properties renovated within a budget.",
    icon: IconCash,
  },
  {
    kind: "energy",
    label: "Energy efficiency",
    description: "Rank by primary energy saved, in total and per euro.",
    icon: IconBolt,
  },
  {
    kind: "emission",
    label: "Emission reduction",
    description: "Rank by CO₂ reduced, in total and per euro.",
    icon: IconLeaf,
  },
];

export function GoalStep() {
  const { state, dispatch } = useStrategyExplorer();
  // Re-seed from context so the budget survives a return visit to this step.
  const [budget, setBudget] = useState<number | "">(
    state.goal?.kind === "financial" && state.goal.maxBudgetEur > 0
      ? state.goal.maxBudgetEur
      : "",
  );

  const selectedGoal = state.goal;

  const handleSelect = (kind: RSERenovationGoal["kind"]) => {
    if (kind === "financial") {
      const budgetValue = typeof budget === "number" ? budget : 0;
      dispatch({
        type: "SET_GOAL",
        goal: { kind: "financial", maxBudgetEur: budgetValue },
      });
    } else if (kind === "energy") {
      dispatch({ type: "SET_GOAL", goal: { kind: "energy" } });
    } else {
      dispatch({ type: "SET_GOAL", goal: { kind: "emission" } });
    }
  };

  const handlePrevious = () => {
    dispatch({ type: "SET_STEP", step: 0 });
  };

  const handleNext = () => {
    if (selectedGoal) {
      dispatch({ type: "SET_STEP", step: 2 });
    }
  };

  return (
    <Stack gap="xl">
      <Title order={2}>Renovation goal</Title>

      <Radio.Group
        aria-label="Renovation goal"
        value={selectedGoal?.kind ?? null}
        onChange={(kind) => handleSelect(kind as RSERenovationGoal["kind"])}
      >
        <Stack gap="md">
          {GOAL_OPTIONS.map((option) => {
            const isSelected = selectedGoal?.kind === option.kind;
            const Icon = option.icon;

            return (
              <Card
                key={option.kind}
                withBorder
                radius="md"
                p={0}
                className={`${classes.selectCard} ${isSelected ? classes.on : ""}`}
              >
                <Radio.Card value={option.kind} p="lg" bd={0} bg="transparent">
                  <Group gap="sm" align="center" wrap="nowrap">
                    <ThemeIcon
                      size={36}
                      radius="md"
                      color={isSelected ? "relife.7" : "gray"}
                      variant={isSelected ? "filled" : "light"}
                    >
                      <Icon size={20} />
                    </ThemeIcon>
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Text fw={600} size="md">
                        {option.label}
                      </Text>
                      <Text size="sm" c="dimmed">
                        {option.description}
                      </Text>
                    </Box>
                    <Radio.Indicator color="relife.7" />
                  </Group>
                </Radio.Card>

                {option.kind === "financial" && isSelected && (
                  <NumberInput
                    label="Maximum budget"
                    description="Across all properties."
                    placeholder="e.g. 1,000,000"
                    prefix="€ "
                    value={budget}
                    onChange={(val) => {
                      const num = typeof val === "number" ? val : "";
                      setBudget(num);
                      dispatch({
                        type: "SET_GOAL",
                        goal: {
                          kind: "financial",
                          maxBudgetEur: typeof num === "number" ? num : 0,
                        },
                      });
                    }}
                    min={0}
                    {...browserNumberSeparators}
                    px="lg"
                    pb="lg"
                  />
                )}
              </Card>
            );
          })}
        </Stack>
      </Radio.Group>

      <StepNavigation
        currentStep={1}
        totalSteps={4}
        onPrevious={handlePrevious}
        previousLabel="Back to portfolio"
        onNext={handleNext}
        nextLabel="Choose packages"
        primaryDisabled={!selectedGoal}
        hint={selectedGoal ? null : "Choose a goal to continue."}
      />
    </Stack>
  );
}
