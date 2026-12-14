/**
 * EnergyMixDisplay Component
 * Shows the breakdown of annual thermal demand into heating and cooling.
 *
 * Values are ideal thermal loads (Q_H, Q_C) derived directly from the
 * Forecasting API simulation. They represent the energy the building needs
 * to maintain comfort, NOT the delivered energy consumed by the HVAC system
 * (actual consumption depends on system efficiency, e.g. heat pump COP).
 */

import {
  Box,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { IconFlame, IconSnowflake } from "@tabler/icons-react";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { formatEnergyPerYear } from "../../utils/formatters";

export function EnergyMixDisplay() {
  const { state } = useHomeAssistant();
  const estimation = state.estimation;

  if (!estimation) {
    return null;
  }

  const { heatingNeed, coolingNeed } = estimation.baseline;

  if (!Number.isFinite(heatingNeed) || !Number.isFinite(coolingNeed)) {
    return null;
  }

  return (
    <Card withBorder radius="md" p="lg">
      <Stack gap="lg">
        <Title order={4}>Energy need</Title>

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <DemandSection
            title="Space heating"
            value={heatingNeed}
            icon={<IconFlame size={16} color="var(--mantine-color-orange-6)" />}
          />
          <DemandSection
            title="Space cooling"
            value={coolingNeed}
            icon={
              <IconSnowflake size={16} color="var(--mantine-color-blue-5)" />
            }
          />
        </SimpleGrid>
      </Stack>
    </Card>
  );
}

interface DemandSectionProps {
  title: string;
  value: number;
  icon: React.ReactNode;
}

function DemandSection({ title, value, icon }: DemandSectionProps) {
  return (
    <Box
      p="md"
      style={{
        backgroundColor: "var(--mantine-color-gray-0)",
        borderRadius: "var(--mantine-radius-sm)",
      }}
    >
      <Group gap="xs" mb="xs">
        {icon}
        <Text size="sm" fw={500}>
          {title}
        </Text>
      </Group>
      <Text size="md" fw={500}>
        {formatEnergyPerYear(value)}
      </Text>
    </Box>
  );
}
