import {
  Box,
  Button,
  Group,
  Loader,
  Paper,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { createElement } from "react";
import type { ArchetypeDetails } from "../../types/archetype";
import type { ArchetypeInfo } from "../../types/forecasting";
import {
  countryFlag,
  countryNameToCode,
  formatArchetypeName,
} from "../../utils/archetypeLabels";
import type {
  ArchetypeChoice,
  ArchetypeChoiceOptions,
} from "./archetypeChoices";
import { getArchetypeKey, getDisplayCountry } from "./buildingSelectorUtils";
import {
  formatNumber,
  getBuildingIcon,
  getCategoryLabel,
  type SelectorCopy,
} from "./selectorConfig";

function BuildingIcon({ category, size }: { category: string; size: number }) {
  return createElement(getBuildingIcon(category), { size });
}

interface ArchetypeResultProps {
  copy: SelectorCopy;
  archetype: ArchetypeInfo;
  details?: ArchetypeDetails;
  detailError?: string;
  selected: boolean;
  loading: boolean;
  /** Set when several archetypes fit and the user has to pick one. */
  onSelect?: () => void;
}

function ArchetypeResult({
  copy,
  archetype,
  details,
  detailError,
  selected,
  loading,
  onSelect,
}: ArchetypeResultProps) {
  const country = getDisplayCountry(archetype.country);
  const code = countryNameToCode(country);

  return (
    <Paper
      radius="md"
      p="sm"
      bg={selected ? `${copy.accentColor}.0` : undefined}
      style={{
        border: `1px solid var(--mantine-color-${
          selected ? `${copy.accentColor}-4` : "gray-3"
        })`,
      }}
    >
      <Group wrap="nowrap" gap="md">
        <ThemeIcon
          variant={selected ? "filled" : "light"}
          color={selected ? copy.accentColor : "gray"}
          size={40}
          radius="xl"
        >
          {selected ? (
            <IconCheck size={22} />
          ) : (
            <BuildingIcon category={archetype.category} size={20} />
          )}
        </ThemeIcon>
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600} size="sm">
            {formatArchetypeName(archetype.name)}
          </Text>
          <Group gap={6} wrap="wrap">
            {code ? <Text size="xs">{countryFlag(code)}</Text> : null}
            {onSelect && (
              <Text size="xs" c="dimmed">
                {archetype.name}
              </Text>
            )}
            {details && (
              <Text size="xs" c="dimmed">
                {formatNumber(details.floorArea)} m², {details.numberOfFloors}{" "}
                floors
              </Text>
            )}
          </Group>
          {detailError && (
            <Text size="xs" c="red" mt={4}>
              {detailError}
            </Text>
          )}
        </Box>
        {onSelect ? (
          <Button
            variant={selected ? "filled" : "default"}
            color={copy.accentColor}
            size="xs"
            loading={loading}
            onClick={onSelect}
          >
            {selected ? copy.selectedLabel : copy.chooseLabel}
          </Button>
        ) : (
          loading && <Loader size="sm" color={copy.accentColor} />
        )}
      </Group>
    </Paper>
  );
}

interface ArchetypeSectionProps {
  copy: SelectorCopy;
  compact: boolean;
  isLoading: boolean;
  choice: ArchetypeChoice;
  options: ArchetypeChoiceOptions;
  detailsByKey: Record<string, ArchetypeDetails>;
  detailErrorsByKey: Record<string, string>;
  selectedKey: string | null;
  selectingKey: string | null;
  onChoiceChange: (patch: Partial<ArchetypeChoice>) => void;
  onSelect: (archetype: ArchetypeInfo) => void;
}

export function ArchetypeSection({
  copy,
  compact,
  isLoading,
  choice,
  options,
  detailsByKey,
  detailErrorsByKey,
  selectedKey,
  selectingKey,
  onChoiceChange,
  onSelect,
}: ArchetypeSectionProps) {
  const { countries, categories, periods, matches } = options;
  const severalMatches = matches.length > 1;

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="md">
        <Text fw={600} size="sm">
          {copy.archetypeTitle}
        </Text>

        {isLoading ? (
          <Group justify="center" py="lg">
            <Loader size="sm" />
            <Text size="sm" c="dimmed">
              Loading reference buildings...
            </Text>
          </Group>
        ) : (
          <>
            <Select
              label="Country"
              placeholder="Select a country"
              searchable
              allowDeselect={false}
              data={countries}
              value={choice.country}
              onChange={(country) => onChoiceChange({ country })}
            />

            <Radio.Group
              label="Building type"
              value={choice.category}
              onChange={(category) => onChoiceChange({ category })}
            >
              <SimpleGrid
                cols={{ base: 1, xs: compact ? 1 : 3, sm: 3 }}
                spacing="sm"
                mt={4}
              >
                {categories.map((category) => {
                  const checked = choice.category === category;
                  return (
                    <Radio.Card
                      key={category}
                      value={category}
                      radius="md"
                      p="sm"
                      style={
                        checked
                          ? {
                              borderColor: `var(--mantine-color-${copy.accentColor}-5)`,
                              backgroundColor: `var(--mantine-color-${copy.accentColor}-0)`,
                            }
                          : undefined
                      }
                    >
                      <Group wrap="nowrap" gap="sm">
                        <ThemeIcon
                          variant="light"
                          color={checked ? copy.accentColor : "gray"}
                          size={36}
                          radius="md"
                        >
                          <BuildingIcon category={category} size={20} />
                        </ThemeIcon>
                        <Text size="sm" fw={600}>
                          {getCategoryLabel(category)}
                        </Text>
                      </Group>
                    </Radio.Card>
                  );
                })}
              </SimpleGrid>
            </Radio.Group>

            <Select
              label="Construction period"
              placeholder="Select a period"
              allowDeselect={false}
              data={periods}
              value={choice.period}
              onChange={(period) => onChoiceChange({ period })}
            />

            {matches.length > 0 && (
              <Stack gap="xs">
                {matches.map((archetype) => {
                  const key = getArchetypeKey(archetype);
                  return (
                    <ArchetypeResult
                      key={key}
                      copy={copy}
                      archetype={archetype}
                      details={detailsByKey[key]}
                      detailError={detailErrorsByKey[key]}
                      selected={key === selectedKey}
                      loading={key === selectingKey}
                      onSelect={
                        severalMatches ? () => onSelect(archetype) : undefined
                      }
                    />
                  );
                })}
              </Stack>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
