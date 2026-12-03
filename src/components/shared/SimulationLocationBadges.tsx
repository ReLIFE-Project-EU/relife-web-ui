import { Badge, Group, Tooltip, type MantineSize } from "@mantine/core";
import { IconMapPin, IconTemperature } from "@tabler/icons-react";
import {
  climateZoneLabels,
  simulationLocationSourceLabels,
} from "../../constants/relifeConcepts";
import type { SimulationLocation } from "../../services/simulatedBuilding";
import { formatCoords } from "../building-selector/selectorConfig";

interface SimulationLocationBadgesProps {
  location: SimulationLocation;
  size?: MantineSize;
}

/** Where the building was simulated and that point's climate zone. */
export function SimulationLocationBadges({
  location,
  size = "md",
}: SimulationLocationBadgesProps) {
  const iconSize = size === "xs" ? 10 : 14;

  return (
    <Group gap={6} wrap="wrap">
      <Tooltip label={formatCoords(location.lat, location.lng)} withArrow>
        <Badge
          variant="light"
          color="gray"
          tt="none"
          size={size}
          leftSection={<IconMapPin size={iconSize} />}
        >
          {simulationLocationSourceLabels[location.source]}
        </Badge>
      </Tooltip>
      {location.zone && (
        <Badge
          variant="light"
          color="gray"
          tt="none"
          size={size}
          leftSection={<IconTemperature size={iconSize} />}
        >
          {climateZoneLabels[location.zone]}
        </Badge>
      )}
    </Group>
  );
}
