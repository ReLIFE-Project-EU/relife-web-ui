import { Box, Group, Stack, Text, type MantineColor } from "@mantine/core";
import {
  IconArrowDown,
  IconBolt,
  IconCircleMinus,
  IconInfoCircle,
  IconSolarPanel,
} from "@tabler/icons-react";
import type {
  MeasureEffectKind,
  MeasureEffectStatement,
} from "../../constants/relifeConcepts";
import { measureEffectProfiles } from "../../constants/relifeConcepts";
import type { RenovationMeasureId } from "../../types/renovation";

const effectStyle: Record<
  MeasureEffectKind,
  {
    color: MantineColor;
    icon: typeof IconArrowDown;
  }
> = {
  lowers: { color: "green", icon: IconArrowDown },
  "indirectly-lowers": { color: "green", icon: IconBolt },
  "does-not-lower": { color: "gray", icon: IconCircleMinus },
  generates: { color: "yellow", icon: IconSolarPanel },
  "reduces-grid-use": { color: "blue", icon: IconBolt },
  excluded: { color: "orange", icon: IconInfoCircle },
  "not-analyzed": { color: "gray", icon: IconInfoCircle },
};

interface MeasureEffectSummaryProps {
  measureId: RenovationMeasureId;
}

export function MeasureEffectSummary({ measureId }: MeasureEffectSummaryProps) {
  const profile = measureEffectProfiles[measureId];
  const statements = [...profile.affects, ...profile.doesNotAffect];

  return (
    <Stack gap={6}>
      {statements.map((statement) => (
        <EffectRow
          key={`${statement.kind}-${statement.label}`}
          statement={statement}
        />
      ))}
    </Stack>
  );
}

function EffectRow({ statement }: { statement: MeasureEffectStatement }) {
  const style = effectStyle[statement.kind];
  const Icon = style.icon;

  return (
    <Group gap={6} wrap="nowrap" align="flex-start">
      <Box
        component="span"
        c={`${style.color}.6`}
        bg={`${style.color}.0`}
        style={{
          alignItems: "center",
          borderRadius: "50%",
          display: "inline-flex",
          flexShrink: 0,
          height: 16,
          justifyContent: "center",
          width: 16,
        }}
      >
        <Icon size={11} />
      </Box>
      <Text span size="xs" c="dimmed" lh={1.35}>
        {statement.label}
      </Text>
    </Group>
  );
}
