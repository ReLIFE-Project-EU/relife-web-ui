import { Group, Text, Tooltip, type MantineSize } from "@mantine/core";
import { IconMapPin, IconTemperature } from "@tabler/icons-react";
import {
  climateZoneLabels,
  simulationLocationSourceLabels,
} from "../../constants/relifeConcepts";
import type { SimulationLocation } from "../../services/simulatedBuilding";
import { formatCoords } from "../building-selector/selectorConfig";

interface SimulationLocationLabelsProps {
  location: SimulationLocation;
  size?: MantineSize;
}

/** Where the building was simulated and that point's climate zone. */
export function SimulationLocationLabels({
  location,
  size = "sm",
}: SimulationLocationLabelsProps) {
  return (
    <Group gap="sm" c="dimmed">
      <Tooltip label={formatCoords(location.lat, location.lng)} withArrow>
        <Group gap={4} wrap="nowrap">
          <IconMapPin size={14} />
          <Text size={size}>
            {simulationLocationSourceLabels[location.source]}
          </Text>
        </Group>
      </Tooltip>
      {location.zone && (
        <Group gap={4} wrap="nowrap">
          <IconTemperature size={14} />
          <Text size={size}>{climateZoneLabels[location.zone]}</Text>
        </Group>
      )}
    </Group>
  );
}
