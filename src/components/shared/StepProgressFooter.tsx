/**
 * StepProgressFooter Component
 * Sticky footer holding the forward action of a long wizard step, with a line
 * naming what is still missing.
 */

import { Button, Group, Paper, Text } from "@mantine/core";
import { IconArrowRight } from "@tabler/icons-react";

interface StepProgressFooterProps {
  /** Names what is still missing; omit once the step can continue. */
  hint?: string | null;
  /** Label for the primary action button. */
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  isLoading?: boolean;
}

export function StepProgressFooter({
  hint,
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  isLoading = false,
}: StepProgressFooterProps) {
  return (
    <Paper
      withBorder
      radius="md"
      p="sm"
      mt="md"
      style={{ position: "sticky", bottom: 16, zIndex: 3 }}
    >
      <Group justify="flex-end" wrap="wrap" gap="md">
        {hint && (
          <Text size="sm" c="dimmed">
            {hint}
          </Text>
        )}
        <Button
          rightSection={<IconArrowRight size={16} />}
          onClick={onPrimary}
          disabled={primaryDisabled || isLoading}
        >
          {primaryLabel}
        </Button>
      </Group>
    </Paper>
  );
}
