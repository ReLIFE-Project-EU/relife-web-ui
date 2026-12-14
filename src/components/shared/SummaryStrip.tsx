/**
 * Strip of labelled values that keeps a wizard's inputs in view on every step.
 */

import { Card, SimpleGrid, Stack, Text } from "@mantine/core";
import { Children, type ReactNode } from "react";
import { MetricEyebrow } from "./MetricEyebrow";
import classes from "./SummaryStrip.module.css";

/** Hairline between cells, drawn by the grid gap over the strip background. */
const CELL_DIVIDER = 1;

export function SummaryStrip({ children }: { children: ReactNode }) {
  const cellCount = Children.toArray(children).length;

  return (
    <Card withBorder radius="md" p={0} className={classes.strip}>
      <SimpleGrid
        cols={{ base: 2, sm: 3, lg: cellCount }}
        spacing={CELL_DIVIDER}
      >
        {children}
      </SimpleGrid>
    </Card>
  );
}

export function SummaryStripCell({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Stack gap={2} px="md" py="xs" className={classes.cell}>
      <MetricEyebrow>{label}</MetricEyebrow>
      <Text
        component="div"
        size="sm"
        fw={600}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {children}
      </Text>
    </Stack>
  );
}
