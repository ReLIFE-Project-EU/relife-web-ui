import {
  Box,
  Button,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { IconCircleCheck } from "@tabler/icons-react";
import { PACKAGE_SELECTION_MAX } from "../../constants";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";
import { packageMeasuresLine } from "./packageSelection";

export function PackageSelector() {
  const { state, dispatch } = useHomeAssistant();
  const { renovation } = useHomeAssistantServices();
  const { suggestedPackages, selectedPackageIds } = state;
  const selectionLimitReached =
    selectedPackageIds.length >= PACKAGE_SELECTION_MAX;

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="baseline">
        <Title order={4}>Renovation options to compare</Title>
        <Text
          size="sm"
          fw={500}
          c={selectionLimitReached ? undefined : "dimmed"}
        >
          {selectedPackageIds.length} of {PACKAGE_SELECTION_MAX} selected
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        Choose up to {PACKAGE_SELECTION_MAX} options for the results comparison.
      </Text>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
        {suggestedPackages.map((pkg) => {
          const isSelected = selectedPackageIds.includes(pkg.id);
          const measuresLine = packageMeasuresLine(
            pkg,
            (measureId) => renovation.getMeasure(measureId)?.name ?? measureId,
          );

          return (
            <Card
              key={pkg.id}
              withBorder
              radius="md"
              p={isSelected ? "calc(var(--mantine-spacing-md) - 1px)" : "md"}
              style={{
                borderColor: isSelected
                  ? "var(--mantine-color-relife-7)"
                  : undefined,
                borderWidth: isSelected ? 2 : 1,
              }}
            >
              <Group
                justify="space-between"
                align="center"
                wrap="nowrap"
                h="100%"
              >
                <Group gap="xs" wrap="nowrap" align="flex-start" miw={0}>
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
                      {pkg.label}
                    </Text>
                    {measuresLine && (
                      <Text size="xs" c="dimmed">
                        {measuresLine}
                      </Text>
                    )}
                  </Box>
                </Group>

                <Button
                  size="xs"
                  variant={isSelected ? "subtle" : "default"}
                  color="gray"
                  style={{ flexShrink: 0 }}
                  onClick={() =>
                    dispatch({ type: "TOGGLE_PACKAGE", packageId: pkg.id })
                  }
                  disabled={!isSelected && selectionLimitReached}
                >
                  {isSelected ? "Remove" : "Select"}
                </Button>
              </Group>
            </Card>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
