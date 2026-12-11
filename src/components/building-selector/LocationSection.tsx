import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { IconMapPin } from "@tabler/icons-react";
import { simulationLocationSourceLabels } from "../../constants/relifeConcepts";
import { BuildingSelectorMap } from "./BuildingSelectorMap";
import { formatCoords, type SelectorCopy } from "./selectorConfig";
import type { BuildingSelectorCoordinates } from "./types";

interface LocationSectionProps {
  copy: SelectorCopy;
  compact: boolean;
  /** Where the pin stands: the user's point, or the catalogue location. */
  pin: BuildingSelectorCoordinates;
  /** Whether the user placed the pin. */
  userPlaced: boolean;
  /** Country the pin falls in; empty when it is outside the known countries. */
  pinCountry: string;
  onLocationChange: (lat: number, lng: number) => void;
  onReset: () => void;
}

export function LocationSection({
  copy,
  compact,
  pin,
  userPlaced,
  pinCountry,
  onLocationChange,
  onReset,
}: LocationSectionProps) {
  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="sm">
        <Group justify="space-between" align="center" gap="xs">
          <Text fw={600} size="sm">
            {copy.locationTitle}
          </Text>
          <Group gap="xs" wrap="wrap">
            <Badge
              variant="light"
              color={userPlaced ? copy.accentColor : "gray"}
              tt="none"
              leftSection={<IconMapPin size={12} />}
            >
              {
                simulationLocationSourceLabels[
                  userPlaced ? "user" : "catalogue"
                ]
              }
            </Badge>
            <Text size="xs" c="dimmed">
              {[pinCountry, formatCoords(pin.lat, pin.lng)]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            {userPlaced && (
              <Button variant="subtle" size="compact-xs" onClick={onReset}>
                Reset
              </Button>
            )}
          </Group>
        </Group>

        <BuildingSelectorMap
          lat={pin.lat}
          lng={pin.lng}
          followPin={!userPlaced}
          compact={compact}
          onLocationChange={onLocationChange}
        />

        <Text size="xs" c="dimmed">
          Click the map or drag the pin to move it.
        </Text>
      </Stack>
    </Paper>
  );
}
