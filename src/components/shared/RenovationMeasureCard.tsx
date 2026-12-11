import {
  Badge,
  Card,
  Checkbox,
  Group,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import type { RenovationMeasureId } from "../../types/renovation";
import type { RenovationMeasure } from "../../services/types";
import { getMeasureIcon } from "../../utils/measureIcons";
import { MeasureEffectSummary } from "./MeasureEffectSummary";

interface RenovationMeasureCardProps {
  measure: RenovationMeasure;
  isSelected: boolean;
  onToggle: (measureId: RenovationMeasureId) => void;
  disabled?: boolean;
  /** Why the measure cannot be chosen for this building. */
  statusLabel?: string;
  tooltipLabel?: string;
  tooltipWidth?: number;
}

function getCategoryColor(category: string): string {
  switch (category) {
    case "envelope":
      return "blue";
    case "systems":
      return "orange";
    case "renewable":
      return "green";
    default:
      return "gray";
  }
}

function getCategoryLabel(category: string): string {
  switch (category) {
    case "envelope":
      return "Envelope";
    case "systems":
      return "Systems";
    case "renewable":
      return "Renewables";
    default:
      return "Other";
  }
}

export function RenovationMeasureCard({
  measure,
  isSelected,
  onToggle,
  disabled,
  statusLabel,
  tooltipLabel = measure.description,
  tooltipWidth = 260,
}: RenovationMeasureCardProps) {
  const categoryColor = getCategoryColor(measure.category);
  const categoryLabel = getCategoryLabel(measure.category);

  return (
    <Card
      withBorder
      radius="lg"
      p="lg"
      h="100%"
      shadow={isSelected ? "md" : "sm"}
      bg={isSelected ? `${categoryColor}.0` : disabled ? "gray.0" : "white"}
      style={{
        borderColor: isSelected
          ? `var(--mantine-color-${categoryColor}-5)`
          : undefined,
        borderWidth: isSelected ? 2 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
        transition: "border-color 150ms ease, box-shadow 150ms ease",
        opacity: disabled ? 0.7 : 1,
      }}
      onClick={() => !disabled && onToggle(measure.id)}
      onKeyDown={(event) => {
        if (!disabled && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onToggle(measure.id);
        }
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
    >
      <Stack gap="md" flex={1}>
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <Text c={disabled ? "gray" : categoryColor}>
              {getMeasureIcon(measure.id)}
            </Text>
            <Stack gap={4}>
              <Text fw={600} size="sm">
                {measure.name}
              </Text>
            </Stack>
          </Group>
          <Tooltip
            label={tooltipLabel}
            position="left"
            multiline
            w={tooltipWidth}
          >
            <IconInfoCircle
              size={16}
              color="var(--mantine-color-gray-5)"
              style={{ cursor: "help", flexShrink: 0 }}
              onClick={(event) => event.stopPropagation()}
            />
          </Tooltip>
        </Group>

        <MeasureEffectSummary measureId={measure.id} />

        <Stack gap="xs" mt="auto">
          <Group justify="space-between" align="center">
            <Badge
              color={disabled ? "gray" : categoryColor}
              variant={isSelected ? "filled" : "light"}
            >
              {categoryLabel}
            </Badge>
            <Checkbox
              checked={isSelected}
              onChange={() => !disabled && onToggle(measure.id)}
              label={
                <Text fw={500} size="sm">
                  {isSelected ? "Selected" : "Select"}
                </Text>
              }
              onClick={(event) => event.stopPropagation()}
              disabled={disabled}
              styles={{
                body: { alignItems: "center" },
                label: { paddingLeft: 8 },
                input: { cursor: disabled ? "not-allowed" : "pointer" },
              }}
            />
          </Group>

          {statusLabel && (
            <Badge color="gray" size="sm" variant="light" fullWidth>
              {statusLabel}
            </Badge>
          )}
          {!measure.isSupported && (
            <Badge color="yellow" size="sm" variant="light" fullWidth>
              Coming soon
            </Badge>
          )}
        </Stack>
      </Stack>
    </Card>
  );
}
