import {
  Box,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { IconCircleCheck } from "@tabler/icons-react";
import {
  relifeConcepts,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import type { AnalysisLevel } from "../../context/types";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";

const LEVELS: { level: AnalysisLevel; conceptId: ConceptId }[] = [
  { level: "break-even", conceptId: "break-even-analysis" },
  { level: "assessment", conceptId: "investment-assessment" },
];

/** How far to take the analysis; one choice for every selected package. */
export function AnalysisLevelSelector() {
  const { state, dispatch } = useHomeAssistant();

  return (
    <Stack gap="sm">
      <Title order={4}>Analysis</Title>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        {LEVELS.map(({ level, conceptId }) => {
          const isSelected = state.analysisLevel === level;
          const concept = relifeConcepts[conceptId];

          return (
            <UnstyledButton
              key={level}
              aria-pressed={isSelected}
              onClick={() => {
                // The reducer clears results on every change; skip a no-op.
                if (!isSelected)
                  dispatch({ type: "SET_ANALYSIS_LEVEL", level });
              }}
            >
              <Card
                withBorder
                radius="md"
                h="100%"
                p={isSelected ? "calc(var(--mantine-spacing-md) - 1px)" : "md"}
                style={{
                  borderColor: isSelected
                    ? "var(--mantine-color-relife-7)"
                    : undefined,
                  borderWidth: isSelected ? 2 : 1,
                }}
              >
                <Group gap="xs" wrap="nowrap" align="flex-start">
                  {isSelected && (
                    <IconCircleCheck
                      size={20}
                      color="var(--mantine-color-relife-7)"
                      style={{ flexShrink: 0 }}
                      aria-hidden
                    />
                  )}
                  <Box miw={0}>
                    <Text fw={600} size="sm">
                      {concept.label}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {concept.description}
                    </Text>
                  </Box>
                </Group>
              </Card>
            </UnstyledButton>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
