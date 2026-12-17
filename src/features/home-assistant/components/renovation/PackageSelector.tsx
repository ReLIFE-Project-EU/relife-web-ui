import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { PACKAGE_SELECTION_MAX } from "../../constants";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";

export function PackageSelector() {
  const { state, dispatch } = useHomeAssistant();
  const { renovation } = useHomeAssistantServices();
  const { suggestedPackages, selectedPackageIds } = state;
  const selectionLimitReached =
    selectedPackageIds.length >= PACKAGE_SELECTION_MAX;

  return (
    <Stack gap="sm">
      <Title order={5}>Renovation options to compare</Title>
      <Text size="sm" c="dimmed">
        Choose up to {PACKAGE_SELECTION_MAX} options for the results comparison.
      </Text>

      {selectionLimitReached && (
        <Alert variant="light" color="blue">
          Deselect one to choose another.
        </Alert>
      )}

      {suggestedPackages.map((pkg) => {
        const isSelected = selectedPackageIds.includes(pkg.id);

        return (
          <Card
            key={pkg.id}
            withBorder
            radius="md"
            p="md"
            bg={isSelected ? "green.0" : "gray.0"}
          >
            <Group justify="space-between" align="flex-start">
              <Box>
                <Group gap="xs" mb={4}>
                  <Text fw={600}>{pkg.label}</Text>
                  <Badge
                    color={isSelected ? "green" : "gray"}
                    variant={isSelected ? "filled" : "light"}
                  >
                    {isSelected ? "Selected" : "Available"}
                  </Badge>
                </Group>
                <Text size="sm">
                  Included measures:{" "}
                  {pkg.measureIds
                    .map((measureId) => renovation.getMeasure(measureId)?.name)
                    .join(", ")}
                </Text>
              </Box>

              <Button
                variant={isSelected ? "light" : "outline"}
                color={isSelected ? "green" : "gray"}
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
    </Stack>
  );
}
