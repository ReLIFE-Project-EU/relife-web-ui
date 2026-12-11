import {
  Alert,
  Badge,
  Button,
  Collapse,
  Group,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconTool } from "@tabler/icons-react";
import type { ArchetypeDetails } from "../../types/archetype";
import {
  RENOVATION_PARTS,
  type RenovationOptions,
  type RenovationPart,
} from "./previousRenovation";
import { MIN_DRAFT_CHANGE, type SelectorCopy } from "./selectorConfig";
import type { BuildingSelectorDraft } from "./types";

const NOT_RENOVATED = "not-renovated";

interface PreviousRenovationSectionProps {
  copy: SelectorCopy;
  details: ArchetypeDetails;
  draft: BuildingSelectorDraft;
  options: RenovationOptions;
  isLoading: boolean;
  loadFailed: boolean;
  hasUnsavedChanges: boolean;
  canApply: boolean;
  opened: boolean;
  onToggle: () => void;
  onDraftChange: (patch: Partial<BuildingSelectorDraft>) => void;
  onApply: () => void;
}

export function PreviousRenovationSection({
  copy,
  details,
  draft,
  options,
  isLoading,
  loadFailed,
  hasUnsavedChanges,
  canApply,
  opened,
  onToggle,
  onDraftChange,
  onApply,
}: PreviousRenovationSectionProps) {
  const renderPart = (part: RenovationPart) => {
    const ownUValue = details.thermalProperties[part.uValueField];
    const draftUValue = draft[part.uValueField];
    const period = draft[part.periodField];
    const partOptions = options[part.element];
    // A typed U-value is neither a period nor the archetype's own value.
    const typed =
      !period &&
      typeof draftUValue === "number" &&
      Math.abs(draftUValue - ownUValue) >= MIN_DRAFT_CHANGE;

    return (
      <Select
        key={part.element}
        label={part.label}
        data={[
          { value: NOT_RENOVATED, label: "Not renovated" },
          ...partOptions.map((option) => ({
            value: option.period,
            label: option.period,
          })),
        ]}
        value={typed ? null : (period ?? NOT_RENOVATED)}
        placeholder="Custom U-value"
        onChange={(value) => {
          const option = partOptions.find((item) => item.period === value);
          onDraftChange({
            [part.periodField]: option?.period ?? null,
            [part.uValueField]: option?.uValue ?? ownUValue,
          });
        }}
        allowDeselect={false}
        disabled={partOptions.length === 0 && !typed}
        size="xs"
      />
    );
  };

  return (
    <Paper withBorder radius="md" p="md" bg="gray.0">
      <Stack gap="sm">
        <Group justify="space-between" align="center">
          <Group gap="xs">
            <ThemeIcon color={copy.accentColor} variant="light" size="sm">
              <IconTool size={14} />
            </ThemeIcon>
            <Text fw={600} size="sm">
              {copy.renovationTitle}
            </Text>
            <Text size="xs" c="dimmed">
              optional
            </Text>
            {hasUnsavedChanges && (
              <Badge color={copy.accentColor} variant="light" size="xs">
                Unsaved changes
              </Badge>
            )}
          </Group>
          <Button
            variant="subtle"
            size="xs"
            onClick={onToggle}
            aria-label={`${opened ? "Hide" : "Edit"} previous renovation`}
            rightSection={
              opened ? (
                <IconChevronUp size={14} />
              ) : (
                <IconChevronDown size={14} />
              )
            }
          >
            {opened ? "Hide" : "Edit"}
          </Button>
        </Group>

        <Collapse in={opened}>
          {isLoading ? (
            <Group justify="center" p="sm">
              <Loader size="sm" color={copy.accentColor} />
            </Group>
          ) : loadFailed ? (
            <Alert color="red" variant="light" p="xs">
              <Text size="sm">Failed to load the renovation periods.</Text>
            </Alert>
          ) : (
            <Stack gap="md">
              <SimpleGrid cols={{ base: 1, xs: 2, sm: 4 }} spacing="xs">
                {RENOVATION_PARTS.map(renderPart)}
              </SimpleGrid>
              <Group justify="flex-end" align="center">
                <Button
                  size="xs"
                  color={copy.accentColor}
                  disabled={!canApply}
                  onClick={onApply}
                >
                  Apply renovation
                </Button>
              </Group>
            </Stack>
          )}
        </Collapse>
      </Stack>
    </Paper>
  );
}
