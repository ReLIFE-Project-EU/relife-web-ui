import { Box, SimpleGrid, Stack, Title, Tooltip } from "@mantine/core";
import {
  HEATING_SYSTEM_CONFLICT_MESSAGE,
  MEASURE_ALREADY_MET_LABEL,
} from "../../constants/relifeConcepts";
import { getMeasureSelectionState } from "../../services/measureNormalization";
import type {
  MeasureCategoryInfo,
  RenovationMeasure,
} from "../../services/types";
import type { RenovationMeasureId } from "../../types/renovation";
import { RenovationMeasureCard } from "./RenovationMeasureCard";

interface RenovationMeasureGridProps {
  categories: readonly MeasureCategoryInfo[];
  measures: readonly RenovationMeasure[];
  selectedIds: readonly RenovationMeasureId[];
  eligibleIds: readonly RenovationMeasureId[];
  /** Measures the building already meets; shown disabled. */
  alreadyMetIds?: readonly RenovationMeasureId[];
  onToggle: (measureId: RenovationMeasureId) => void;
  professional?: boolean;
}

export function RenovationMeasureGrid({
  categories,
  measures,
  selectedIds,
  eligibleIds,
  alreadyMetIds = [],
  onToggle,
  professional = false,
}: RenovationMeasureGridProps) {
  return (
    <Stack gap="lg">
      {categories.map((category) => (
        <Box key={category.id}>
          <Title order={5} tt="uppercase" c="dimmed" size="sm" mb="sm">
            {category.label}
          </Title>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
            {measures
              .filter((measure) => measure.category === category.id)
              .map((measure) => {
                const selection = getMeasureSelectionState(
                  measure.id,
                  selectedIds,
                  eligibleIds,
                );
                const alreadyMet = alreadyMetIds.includes(measure.id);
                return (
                  <Tooltip
                    key={measure.id}
                    label={HEATING_SYSTEM_CONFLICT_MESSAGE}
                    disabled={!selection.mutuallyExclusiveDisabled}
                    multiline
                  >
                    <Box>
                      <RenovationMeasureCard
                        measure={
                          selection.isAnalysisEligible
                            ? { ...measure, isSupported: true }
                            : measure
                        }
                        isSelected={selection.isSelected}
                        disabled={selection.disabled || alreadyMet}
                        statusLabel={
                          alreadyMet ? MEASURE_ALREADY_MET_LABEL : undefined
                        }
                        onToggle={onToggle}
                        tooltipLabel={
                          professional
                            ? (measure.technicalDescription ??
                              measure.description)
                            : measure.description
                        }
                        tooltipWidth={professional ? 320 : 260}
                      />
                    </Box>
                  </Tooltip>
                );
              })}
          </SimpleGrid>
        </Box>
      ))}
    </Stack>
  );
}
