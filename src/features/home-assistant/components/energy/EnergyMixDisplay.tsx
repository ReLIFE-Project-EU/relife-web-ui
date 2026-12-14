/**
 * EnergyMixDisplay Component
 * Shows the breakdown of annual thermal demand into heating and cooling.
 *
 * Values are ideal thermal loads (Q_H, Q_C) derived directly from the
 * Forecasting API simulation. They represent the energy the building needs
 * to maintain comfort, NOT the delivered energy consumed by the HVAC system
 * (actual consumption depends on system efficiency, e.g. heat pump COP).
 */

import { Card, Group, SimpleGrid, Stack, Title } from "@mantine/core";
import { IconFlame, IconSnowflake } from "@tabler/icons-react";
import { relifeConcepts } from "../../../../constants/relifeConcepts";
import { ConceptLabel, MetricCard } from "../shared";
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
        <Title order={4}>
          {relifeConcepts["annual-building-thermal-needs"].shortLabel}
        </Title>

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <DemandSection
            conceptId="space-heating-need"
            value={heatingNeed}
            icon={<IconFlame size={16} color="var(--mantine-color-orange-6)" />}
          />
          <DemandSection
            conceptId="space-cooling-need"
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
  conceptId: "space-heating-need" | "space-cooling-need";
  value: number;
  icon: React.ReactNode;
}

function DemandSection({ conceptId, value, icon }: DemandSectionProps) {
  return (
    <MetricCard
      label={
        <Group gap="xs" wrap="nowrap">
          {icon}
          <ConceptLabel conceptId={conceptId} withUnit={false} size="xs" />
        </Group>
      }
      value={formatEnergyPerYear(value)}
    />
  );
}
