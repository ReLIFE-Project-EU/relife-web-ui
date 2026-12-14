/**
 * StepNavigation Component
 * Provides consistent navigation buttons for wizard steps.
 */

import { Button, Group, Text } from "@mantine/core";
import {
  IconArrowLeft,
  IconArrowRight,
  IconCalculator,
  IconRefresh,
} from "@tabler/icons-react";

interface StepNavigationProps {
  /** Current step index (0-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps: number;
  /** Callback for going to previous step */
  onPrevious?: () => void;
  /** Label for the previous button */
  previousLabel?: string;
  /** Callback for going to next step (if not using primary action) */
  onNext?: () => void;
  /** Label for the next button */
  nextLabel?: string;
  /** Primary action callback (replaces Next on certain steps) */
  onPrimaryAction?: () => void;
  /** Label for the primary action button */
  primaryActionLabel?: string;
  /** Whether the primary action is loading */
  isLoading?: boolean;
  /** Whether navigation is disabled */
  disabled?: boolean;
  /** Whether the primary action should be disabled */
  primaryDisabled?: boolean;
  /** Names what is still missing while the forward button is disabled. */
  hint?: string | null;
  /** Shown on the last step in place of a forward button. */
  onStartOver?: () => void;
}

export function StepNavigation({
  currentStep,
  totalSteps,
  onPrevious,
  previousLabel = "Previous",
  onNext,
  nextLabel = "Next",
  onPrimaryAction,
  primaryActionLabel,
  isLoading = false,
  disabled = false,
  primaryDisabled = false,
  hint,
  onStartOver,
}: StepNavigationProps) {
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1;

  // Use primary action if provided, otherwise use standard next
  const hasPrimaryAction = onPrimaryAction && primaryActionLabel;

  return (
    <Group justify="space-between" mt="xl">
      {/* Previous button (hidden on first step but takes space for alignment) */}
      <div>
        {!isFirstStep && (
          <Button
            variant="default"
            leftSection={<IconArrowLeft size={16} />}
            onClick={onPrevious}
            disabled={disabled || isLoading}
          >
            {previousLabel}
          </Button>
        )}
      </div>

      {/* Next / Primary Action button */}
      <Group gap="md">
        {hint && (
          <Text size="sm" c="dimmed">
            {hint}
          </Text>
        )}
        {hasPrimaryAction ? (
          <Button
            leftSection={<IconCalculator size={16} />}
            onClick={onPrimaryAction}
            disabled={disabled || primaryDisabled || isLoading}
          >
            {primaryActionLabel}
          </Button>
        ) : !isLastStep ? (
          <Button
            rightSection={<IconArrowRight size={16} />}
            onClick={onNext}
            disabled={disabled || isLoading || primaryDisabled}
          >
            {nextLabel}
          </Button>
        ) : onStartOver ? (
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            onClick={onStartOver}
            disabled={disabled || isLoading}
          >
            Start over
          </Button>
        ) : null}
      </Group>
    </Group>
  );
}
