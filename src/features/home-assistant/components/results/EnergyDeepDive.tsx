import { Box, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { ConceptExplainer, DeltaBadge } from "../../../../components/shared";
import {
  compactConceptLabel,
  relifeConcepts,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import { energyPerSquareMetre } from "../../../../services/energyUtils";
import type { RenovationScenario } from "../../context/types";
import {
  calculatePercentChange,
  formatCarbonTonnes,
  formatCount,
  formatDecimal,
  formatHealthyLifeDays,
  formatHealthyLifeDaysSaved,
  formatLifetimeCarbon,
  formatNumber,
  formatPercent,
  toHealthyLifeDays,
} from "../../utils/formatters";
import classes from "./ResultsLayout.module.css";
import shared from "../../../../components/shared/ResultsLayout.module.css";

const PERCENT_PER_RATIO = 100;

interface EnergyDeepDiveProps {
  current: RenovationScenario;
  selected: RenovationScenario;
  projectLifetime: number;
  floorArea?: number;
}

export function EnergyDeepDive({
  current,
  selected,
  projectLifetime,
  floorArea,
}: EnergyDeepDiveProps) {
  return (
    <div className={shared.deepCols}>
      <div>
        <h3 className={shared.deepHeading}>Energy &amp; health</h3>
        <ComparisonRow
          conceptId="annual-building-thermal-needs"
          value={selected.annualEnergyNeeds}
          today={current.annualEnergyNeeds}
          floorArea={floorArea}
        />
        {selected.deliveredTotal !== undefined &&
          current.deliveredTotal !== undefined && (
            <ComparisonRow
              conceptId="system-energy-consumption"
              value={selected.deliveredTotal}
              today={current.deliveredTotal}
              floorArea={floorArea}
            />
          )}
        {selected.annualEmissionsTonCo2e !== undefined &&
          current.annualEmissionsTonCo2e !== undefined && (
            <ComparisonRow
              conceptId="operational-co2-emissions"
              value={selected.annualEmissionsTonCo2e}
              today={current.annualEmissionsTonCo2e}
              format={formatDecimal}
            />
          )}
        <DetailRow
          conceptId="thermal-health-impact"
          value={formatHealthyLifeDaysSaved(
            toHealthyLifeDays(selected.avoidedThermalDalyPerPerson),
          )}
          detail={`${formatHealthyLifeDays(toHealthyLifeDays(current.annualThermalDalyPerPerson))} today`}
        />
      </div>

      <Stack gap="md">
        <div>
          <Group justify="space-between" gap="xs" wrap="nowrap">
            <h3 className={shared.deepHeading}>Measures included</h3>
            <Text size="xs" c="dimmed">
              {formatCount(selected.measures.length, "measure")}
            </Text>
          </Group>
          {selected.measures.length ? (
            <ul className={classes.measuresList}>
              {selected.measures.map((measure) => (
                <li className={classes.detailRow} key={measure}>
                  {measure}
                </li>
              ))}
            </ul>
          ) : (
            <Text size="sm" c="dimmed" fs="italic">
              No measures selected for this package.
            </Text>
          )}
        </div>

        <div>
          <h3 className={shared.deepHeading}>Carbon</h3>
          <DetailRow
            conceptId="embodied-carbon"
            value={formatCarbonTonnes(selected.embodiedCarbonKgCo2e)}
          />
          <DetailRow
            conceptId="whole-life-carbon"
            value={formatLifetimeCarbon(selected, projectLifetime)}
          />
        </div>
      </Stack>

      {selected.pvGeneration !== undefined && (
        <Box style={{ gridColumn: "1 / -1" }}>
          <h3 className={shared.deepHeading}>Solar PV</h3>
          <SimpleGrid
            cols={{ base: 1, sm: 3 }}
            spacing="xl"
            verticalSpacing={0}
          >
            <DetailRow
              conceptId="pv-generation"
              value={formatNumber(selected.pvGeneration)}
            />
            {selected.pvSelfConsumption !== undefined && (
              <DetailRow
                conceptId="pv-self-consumption"
                value={formatNumber(selected.pvSelfConsumption)}
                detail={
                  selected.pvSelfConsumptionRate !== undefined
                    ? `${formatPercent(selected.pvSelfConsumptionRate * PERCENT_PER_RATIO)} of generation`
                    : undefined
                }
              />
            )}
            {selected.pvGridExport !== undefined && (
              <DetailRow
                conceptId="pv-grid-export"
                value={formatNumber(selected.pvGridExport)}
              />
            )}
          </SimpleGrid>
        </Box>
      )}
    </div>
  );
}

function ComparisonRow({
  conceptId,
  value,
  today,
  floorArea,
  format = formatNumber,
}: {
  conceptId: ConceptId;
  value: number;
  today: number;
  floorArea?: number;
  format?: (value: number) => string;
}) {
  const perM2 = energyPerSquareMetre(value, floorArea);
  const todayPerM2 = energyPerSquareMetre(today, floorArea);

  return (
    <DetailRow
      conceptId={conceptId}
      value={format(value)}
      detail={`${format(today)} today`}
      change={calculatePercentChange(today, value)}
      intensity={
        perM2 !== undefined && todayPerM2 !== undefined
          ? `${formatNumber(perM2)} ${relifeConcepts["energy-intensity"].unit}, ${formatNumber(todayPerM2)} today`
          : undefined
      }
    />
  );
}

function DetailRow({
  conceptId,
  value,
  detail,
  change,
  intensity,
}: {
  conceptId: ConceptId;
  value: string;
  detail?: string;
  change?: number;
  intensity?: string;
}) {
  return (
    <div className={classes.detailRow}>
      <div>
        {compactConceptLabel(conceptId)}{" "}
        <ConceptExplainer conceptId={conceptId} />
        {conceptId !== "thermal-health-impact" && (
          <Text size="xs" c="dimmed">
            {relifeConcepts[conceptId].unit}
          </Text>
        )}
        {intensity && (
          <Text size="xs" c="dimmed">
            {intensity}
          </Text>
        )}
      </div>
      <div>
        <Group justify="flex-end" gap="xs" wrap="nowrap">
          {change !== undefined && <DeltaBadge delta={change} />}
          <strong>{value}</strong>
        </Group>
        {detail && (
          <Text size="xs" c="dimmed">
            {detail}
          </Text>
        )}
      </div>
    </div>
  );
}
