/**
 * BuildingResultsTable
 * Sortable, filterable per-building results table with row-click drill-down.
 *
 * Extracted from the original `ResultsStep` table; column data and tooltips
 * are preserved exactly. Adds local sort/filter state and a row-click hook.
 */

import {
  Anchor,
  Badge,
  Box,
  Card,
  Group,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  IconChevronDown,
  IconChevronUp,
  IconInfoCircle,
  IconSelector,
} from "@tabler/icons-react";
import { useMemo, useState, type ReactNode } from "react";
import { DeltaBadge } from "../../../../components/shared/DeltaValue";
import { MetricEyebrow } from "../../../../components/shared/MetricEyebrow";
import { ReadingText } from "../../../../components/shared/ReadingText";
import {
  readMetric,
  type AppraisalMetric,
  type Reading,
} from "../../../../services/appraisalReadout";
import {
  formatCurrency,
  formatEnergyPerYear,
  formatNumber,
  getEnergyReduction,
} from "../../../../utils/formatters";
import { energyPerSquareMetre } from "../../../../services/energyUtils";
import type { PRABuilding, BuildingAnalysisResult } from "../../context/types";
import {
  appraisedFigures,
  resolveSavingsAvailability,
  savingsAvailabilityExplanation,
  savingsAvailabilityLabel,
  type SavingsAvailability,
} from "../../../../services/savingsState";
import { baselineScenarioOf, renovatedOf } from "../../services/scenarioLookup";
import { UNFINISHED_BUILDING_STATUS_LABEL } from "../../constants";
import {
  compactConceptLabel,
  relifeConcepts,
  type ConceptPrefix,
} from "../../../../constants/relifeConcepts";

type StatusFilter =
  | "all"
  | "pending"
  | "running"
  | "success"
  | "error"
  | "rejected"
  /** Appraised, and the investment does not pay off. */
  | "unprofitable"
  /** Analyzed, but the financial appraisal never ran. */
  | "not-appraised";

/**
 * Below this the table scrolls sideways rather than compressing. Set from the
 * width at which the system-energy value stops wrapping, which is wider than
 * the mockup's 900 because the real screen keeps the full concept labels.
 */
const TABLE_MIN_WIDTH = 1040;

/** Faint rule continuing the header's group divider down through the body. */
const GROUP_BORDER = "1px solid var(--mantine-color-gray-2)";

type SortKey =
  | "name"
  | "energyReduction"
  | "systemEnergy"
  | "npv"
  | "roi"
  | "pbp";

/** What the system energy column shows: the yearly total or the value per m². */
type EnergyBasis = "year" | "m2";

const ENERGY_BASIS_OPTIONS: { value: EnergyBasis; label: string }[] = [
  { value: "year", label: "Per year" },
  { value: "m2", label: "Per m²" },
];

interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

interface RowVm {
  building: PRABuilding;
  result: BuildingAnalysisResult;
  isSuccess: boolean;
  availability: SavingsAvailability;
  energyReduction: number | undefined;
  /** System energy consumption after renovation, kWh/year. */
  deliveredAfter: number | undefined;
  /** The same figure per m² of floor area. */
  deliveredAfterPerM2: number | undefined;
  npv: number | undefined;
  /** Null when the service returned no ROI (shown as n/a). */
  roi: number | null | undefined;
  pbp: number | undefined;
}

interface BuildingResultsTableProps {
  buildings: PRABuilding[];
  results: Record<string, BuildingAnalysisResult>;
  onRowClick?: (vm: RowVm) => void;
}

function buildRowVms(
  buildings: PRABuilding[],
  results: Record<string, BuildingAnalysisResult>,
): RowVm[] {
  return buildings
    .map((building) => {
      const result = results[building.id];
      if (!result) return null;
      const isSuccess = result.status === "success";
      const renovated = renovatedOf(result);
      const fr = result.financialResults;
      const availability = resolveSavingsAvailability(renovated, fr);
      const energyBefore = result.estimation?.baseline.thermalNeed;
      const energyAfter = renovated?.annualEnergyNeeds;
      const energyReduction = getEnergyReduction(energyBefore, energyAfter);
      const forecasts = isSuccess
        ? appraisedFigures(fr)?.pointForecasts
        : undefined;
      return {
        building,
        result,
        isSuccess,
        availability,
        energyReduction,
        deliveredAfter: renovated?.deliveredTotal,
        deliveredAfterPerM2: energyPerSquareMetre(
          renovated?.deliveredTotal,
          result.estimation?.simulated.modeledFloorArea,
        ),
        npv: forecasts?.NPV,
        roi: forecasts?.ROI,
        pbp: forecasts?.PBP,
      } satisfies RowVm;
    })
    .filter((v): v is RowVm => v !== null);
}

function applyStatusFilter(rows: RowVm[], filter: StatusFilter): RowVm[] {
  if (filter === "all") return rows;
  if (filter === "unprofitable") {
    // Requires an appraisal: a skipped or missing one has no NPV to judge.
    return rows.filter(
      (r) =>
        r.isSuccess &&
        r.availability === "appraised" &&
        r.npv !== undefined &&
        r.npv <= 0,
    );
  }
  if (filter === "not-appraised") {
    return rows.filter(
      (r) =>
        r.isSuccess &&
        r.availability !== "appraised" &&
        r.availability !== "unknown",
    );
  }
  return rows.filter((r) => r.result.status === filter);
}

function systemEnergyOf(row: RowVm, basis: EnergyBasis): number | undefined {
  return basis === "m2" ? row.deliveredAfterPerM2 : row.deliveredAfter;
}

function applySort(
  rows: RowVm[],
  sort: SortState,
  energyBasis: EnergyBasis,
): RowVm[] {
  const dir = sort.dir === "asc" ? 1 : -1;
  const missingLast = dir * Infinity;
  const get = (r: RowVm): number | string => {
    switch (sort.key) {
      case "name":
        return r.building.name.toLowerCase();
      case "energyReduction":
        return r.energyReduction ?? missingLast;
      case "systemEnergy":
        return systemEnergyOf(r, energyBasis) ?? missingLast;
      case "npv":
        return r.npv ?? missingLast;
      case "roi":
        return r.roi ?? missingLast;
      case "pbp":
        return r.pbp ?? missingLast;
    }
  };
  return [...rows].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (typeof va === "number" && typeof vb === "number") {
      return (va - vb) * dir;
    }
    return String(va).localeCompare(String(vb)) * dir;
  });
}

export function BuildingResultsTable({
  buildings,
  results,
  onRowClick,
}: BuildingResultsTableProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortState>({ key: "npv", dir: "desc" });
  const [energyBasis, setEnergyBasis] = useState<EnergyBasis>("year");

  const allRows = useMemo(
    () => buildRowVms(buildings, results),
    [buildings, results],
  );

  const filteredRows = useMemo(
    () => applyStatusFilter(allRows, filter),
    [allRows, filter],
  );

  const visibleRows = useMemo(
    () => applySort(filteredRows, sort, energyBasis),
    [filteredRows, sort, energyBasis],
  );

  const showDeliveredEnergyColumn = visibleRows.some(({ result }) => {
    const renovated = renovatedOf(result);
    return (
      baselineScenarioOf(result)?.deliveredTotal !== undefined ||
      renovated?.deliveredTotal !== undefined
    );
  });

  const toggleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir: key === "name" ? "asc" : "desc",
          },
    );
  };

  // The bar in the NPV column is read against the largest magnitude on screen,
  // so it rescales when the filter changes rather than against a fixed maximum.
  const maxAbsNpv = visibleRows.reduce(
    (max, { npv }) => (npv === undefined ? max : Math.max(max, Math.abs(npv))),
    0,
  );

  const energyColumnCount = showDeliveredEnergyColumn ? 2 : 1;

  return (
    <Card withBorder radius="md" p={0}>
      <Group p="md" gap="sm" wrap="wrap">
        <Select
          aria-label="Filter by status"
          data={[
            { value: "all", label: "All buildings" },
            { value: "success", label: "Successful" },
            { value: "unprofitable", label: "Does not pay off (NPV ≤ 0)" },
            { value: "not-appraised", label: "Not appraised" },
            ...(["rejected", "error", "pending", "running"] as const).map(
              (status) => ({
                value: status,
                label: UNFINISHED_BUILDING_STATUS_LABEL[status],
              }),
            ),
          ]}
          value={filter}
          onChange={(v) => setFilter((v as StatusFilter | null) ?? "all")}
          allowDeselect={false}
          w={180}
        />
        {showDeliveredEnergyColumn && (
          <SegmentedControl
            aria-label={`${relifeConcepts["system-energy-consumption"].label} shown per year or per square metre`}
            data={ENERGY_BASIS_OPTIONS}
            value={energyBasis}
            onChange={(value) => setEnergyBasis(value as EnergyBasis)}
          />
        )}
        {onRowClick && (
          <Text size="xs" c="dimmed">
            Click a row for the full breakdown.
          </Text>
        )}
        <Group ml="auto" gap="xs">
          <Badge variant="light" color="gray" size="lg">
            {visibleRows.length} of {allRows.length}
          </Badge>
        </Group>
      </Group>

      <Table.ScrollContainer minWidth={TABLE_MIN_WIDTH}>
        <Table highlightOnHover withTableBorder={false}>
          <Table.Thead>
            <Table.Tr>
              <GroupTh colSpan={2}>Building</GroupTh>
              <GroupTh colSpan={energyColumnCount} groupStart>
                Energy performance
              </GroupTh>
              <GroupTh colSpan={3} groupStart>
                Financial outcome
              </GroupTh>
            </Table.Tr>
            <Table.Tr>
              <Table.Th w={34} />
              <SortableTh
                label="Name"
                sortKey="name"
                sort={sort}
                onSort={toggleSort}
              />
              <SortableTh
                prefix="Reduction in"
                label={relifeConcepts["annual-building-thermal-needs"].label}
                unit="%"
                sortKey="energyReduction"
                sort={sort}
                onSort={toggleSort}
                numeric
                groupStart
              />
              {showDeliveredEnergyColumn && (
                <SortableTh
                  label={relifeConcepts["system-energy-consumption"].label}
                  unit={
                    energyBasis === "m2"
                      ? relifeConcepts["energy-intensity"].unit
                      : relifeConcepts["system-energy-consumption"].unit
                  }
                  sortKey="systemEnergy"
                  sort={sort}
                  onSort={toggleSort}
                  numeric
                />
              )}
              <SortableTh
                label={compactConceptLabel("npv")}
                unit={relifeConcepts.npv.unit}
                sortKey="npv"
                sort={sort}
                onSort={toggleSort}
                numeric
                groupStart
              />
              <SortableTh
                label={compactConceptLabel("roi")}
                unit={relifeConcepts.roi.unit}
                sortKey="roi"
                sort={sort}
                onSort={toggleSort}
                numeric
              />
              <SortableTh
                label={relifeConcepts["payback-period"].label}
                unit={relifeConcepts["payback-period"].unit}
                sortKey="pbp"
                sort={sort}
                onSort={toggleSort}
                numeric
              />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visibleRows.map((row, index) => (
              <ResultsRow
                key={row.building.id}
                row={row}
                rank={index + 1}
                maxAbsNpv={maxAbsNpv}
                showDeliveredEnergyColumn={showDeliveredEnergyColumn}
                energyBasis={energyBasis}
                onClick={onRowClick}
              />
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      {visibleRows.length === 0 && (
        <Stack align="center" py="xl" gap={4}>
          <Text size="sm" fw={600}>
            No matching buildings
          </Text>
          <Text size="xs" c="dimmed">
            Adjust the status filter to see more rows.
          </Text>
        </Stack>
      )}
    </Card>
  );
}

function ResultsRow({
  row,
  rank,
  maxAbsNpv,
  showDeliveredEnergyColumn,
  energyBasis,
  onClick,
}: {
  row: RowVm;
  rank: number;
  maxAbsNpv: number;
  showDeliveredEnergyColumn: boolean;
  energyBasis: EnergyBasis;
  onClick?: (vm: RowVm) => void;
}) {
  const { building, result, isSuccess, availability, energyReduction, npv } =
    row;
  // A skipped appraisal has no figures; its cells render dimmed as unavailable.
  const appraised = availability === "appraised";
  const fr = result.financialResults;
  const read = (metric: AppraisalMetric): Reading =>
    isSuccess ? readMetric(fr?.appraisal, metric) : { kind: "unavailable" };
  // Baseline scenario, not the step-1 estimation: this is the figure the
  // Financial service prices savings against, and what the portfolio summary
  // above this table already sums.
  const deliveredBefore = baselineScenarioOf(result)?.deliveredTotal;
  const { deliveredAfter } = row;
  const systemEnergy = systemEnergyOf(row, energyBasis);
  const deliveredEnergyReduction = getEnergyReduction(
    deliveredBefore,
    deliveredAfter,
  );

  return (
    <Table.Tr
      onClick={onClick ? () => onClick(row) : undefined}
      style={onClick ? { cursor: "pointer" } : undefined}
    >
      <Table.Td
        w={34}
        style={{ fontVariantNumeric: "tabular-nums", verticalAlign: "middle" }}
      >
        <Text fz="xs" c="gray.5">
          {rank}
        </Text>
      </Table.Td>
      <Table.Td style={{ verticalAlign: "middle" }}>
        <Group gap="xs" wrap="wrap">
          {onClick ? (
            <Anchor
              component="button"
              type="button"
              size="sm"
              fw={500}
              c="inherit"
              ta="left"
              underline="always"
              aria-label={`View breakdown for ${building.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onClick(row);
              }}
            >
              {building.name}
            </Anchor>
          ) : (
            <Text size="sm" fw={500}>
              {building.name}
            </Text>
          )}
          <RowStatusBadge row={row} />
          {(result.costSource?.capexFromLookup ||
            result.costSource?.opexFromLookup) && (
            <Badge
              variant="light"
              color="blue"
              size="xs"
              leftSection={<IconInfoCircle size={11} />}
            >
              Estimated cost
            </Badge>
          )}
        </Group>
      </Table.Td>
      <Table.Td
        ta="right"
        style={{ borderLeft: GROUP_BORDER, verticalAlign: "middle" }}
      >
        {energyReduction !== undefined ? (
          <DeltaBadge delta={energyReduction} higherIsBetter={false} />
        ) : (
          "—"
        )}
      </Table.Td>
      {showDeliveredEnergyColumn && (
        <Table.Td ta="right" style={{ verticalAlign: "middle" }}>
          {systemEnergy !== undefined ? (
            <Group gap="xs" wrap="nowrap" justify="flex-end">
              <Text size="sm" style={{ fontVariantNumeric: "tabular-nums" }}>
                {energyBasis === "m2"
                  ? `${formatNumber(systemEnergy)} ${relifeConcepts["energy-intensity"].unit}`
                  : formatEnergyPerYear(systemEnergy)}
              </Text>
              {deliveredEnergyReduction !== undefined ? (
                <DeltaBadge
                  delta={deliveredEnergyReduction}
                  higherIsBetter={false}
                />
              ) : (
                <Text size="xs" c="dimmed">
                  Baseline unavailable
                </Text>
              )}
            </Group>
          ) : (
            "—"
          )}
        </Table.Td>
      )}
      <Table.Td
        ta="right"
        style={{ borderLeft: GROUP_BORDER, verticalAlign: "middle" }}
      >
        {npv !== undefined ? (
          <NpvCell value={npv} maxAbs={maxAbsNpv} />
        ) : result.status === "error" ? (
          <Text size="xs" c="red">
            {(result.error ?? "").substring(0, 40)}
          </Text>
        ) : isSuccess || result.status === "rejected" ? (
          <Text size="sm" c="dimmed">
            <ReadingText reading={read("NPV")} />
          </Text>
        ) : (
          "—"
        )}
      </Table.Td>
      <Table.Td ta="right" style={{ verticalAlign: "middle" }}>
        <Text
          size="sm"
          c={appraised ? undefined : "dimmed"}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          <ReadingText reading={read("ROI")} />
        </Text>
      </Table.Td>
      <Table.Td ta="right" style={{ verticalAlign: "middle" }}>
        <Text
          size="sm"
          c={appraised ? undefined : "dimmed"}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          <ReadingText reading={read("PBP")} />
        </Text>
      </Table.Td>
    </Table.Tr>
  );
}

/**
 * NPV with a bar sized against the largest magnitude on screen, so rows can be
 * compared without reading every number. Magnitude only: the sign is already
 * carried by the colour and the value itself.
 */
function NpvCell({ value, maxAbs }: { value: number; maxAbs: number }) {
  const negative = value < 0;
  const ratio = maxAbs > 0 ? Math.abs(value) / maxAbs : 0;

  return (
    <Group gap={10} wrap="nowrap" justify="flex-end">
      <Box
        style={{
          flex: 1,
          minWidth: 40,
          height: 8,
          borderRadius: "var(--mantine-radius-sm)",
          backgroundColor: "var(--mantine-color-gray-1)",
          overflow: "hidden",
        }}
      >
        <Box
          style={{
            width: `${ratio * 100}%`,
            height: "100%",
            borderRadius: "var(--mantine-radius-sm)",
            backgroundColor: negative
              ? "var(--mantine-color-red-6)"
              : "var(--mantine-color-green-6)",
          }}
        />
      </Box>
      <Text
        fz={15}
        fw={600}
        c={negative ? "red.7" : "green.7"}
        style={{
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {formatCurrency(value)}
      </Text>
    </Group>
  );
}

/**
 * A fully-funded renovation is a good outcome, not a failure, so it is the one
 * unappraised state that is not flagged in warning colours.
 */
const AVAILABILITY_BADGE_COLOR: Record<SavingsAvailability, string> = {
  appraised: "gray",
  "no-savings": "yellow",
  "fully-funded": "teal",
  "not-priceable": "gray",
  unknown: "gray",
};

function RowStatusBadge({ row }: { row: RowVm }) {
  const { result, isSuccess, availability } = row;

  if (isSuccess && availability !== "appraised") {
    return (
      <Tooltip
        label={savingsAvailabilityExplanation[availability]}
        multiline
        w={300}
        position="bottom-start"
      >
        <Badge
          color={AVAILABILITY_BADGE_COLOR[availability]}
          variant="light"
          size="sm"
          leftSection={<IconInfoCircle size={11} />}
          style={{ cursor: "default" }}
        >
          {savingsAvailabilityLabel[availability]}
        </Badge>
      </Tooltip>
    );
  }

  if (result.status === "rejected" && result.rejection) {
    return (
      <Tooltip
        label={
          <Stack gap={4}>
            {result.rejection.reasons.map((reason, i) => (
              <Text key={i} size="xs" fw={i === 0 ? 600 : 400}>
                {reason.message}
              </Text>
            ))}
            {result.rejection.remediation && (
              <Text size="xs">{result.rejection.remediation}</Text>
            )}
          </Stack>
        }
        multiline
        w={320}
        position="bottom-start"
      >
        <Badge
          color="orange"
          size="sm"
          variant="light"
          leftSection={<IconInfoCircle size={11} />}
          style={{ cursor: "default" }}
        >
          {UNFINISHED_BUILDING_STATUS_LABEL.rejected}
        </Badge>
      </Tooltip>
    );
  }

  if (result.status === "error") {
    return (
      <Badge color="red" size="sm" variant="light">
        {UNFINISHED_BUILDING_STATUS_LABEL.error}
      </Badge>
    );
  }

  if (result.status === "running" || result.status === "pending") {
    return (
      <Badge color="yellow" size="sm" variant="light">
        {UNFINISHED_BUILDING_STATUS_LABEL[result.status]}
      </Badge>
    );
  }

  return null;
}

/** Column-group label spanning the header's first tier. */
function GroupTh({
  colSpan,
  groupStart,
  children,
}: {
  colSpan: number;
  groupStart?: boolean;
  children: ReactNode;
}) {
  return (
    <Table.Th
      colSpan={colSpan}
      style={{
        backgroundColor: "var(--mantine-color-gray-0)",
        borderLeft: groupStart ? GROUP_BORDER : undefined,
      }}
    >
      <MetricEyebrow>{children}</MetricEyebrow>
    </Table.Th>
  );
}

/**
 * Header title over its unit. Moving the unit out of the cells is what lets
 * every numeric cell stay on one line.
 */
function ThLabel({
  prefix,
  label,
  unit,
  active,
  numeric,
}: {
  prefix?: ConceptPrefix;
  label: ReactNode;
  unit?: string;
  active?: boolean;
  numeric?: boolean;
}) {
  return (
    <Stack gap={0} align={numeric ? "flex-end" : undefined}>
      {prefix && <MetricEyebrow>{prefix}</MetricEyebrow>}
      <Text fz={13} fw={700} c={active ? "relife.7" : undefined}>
        {label}
      </Text>
      {unit && (
        <Text fz={11} fw={400} c="dimmed">
          {unit}
        </Text>
      )}
    </Stack>
  );
}

function SortableTh({
  prefix,
  label,
  unit,
  sortKey,
  sort,
  onSort,
  numeric,
  groupStart,
}: {
  prefix?: ConceptPrefix;
  label: string;
  unit?: string;
  sortKey: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
  numeric?: boolean;
  groupStart?: boolean;
}) {
  const active = sort.key === sortKey;
  const Icon = !active
    ? IconSelector
    : sort.dir === "asc"
      ? IconChevronUp
      : IconChevronDown;
  return (
    <Table.Th style={{ borderLeft: groupStart ? GROUP_BORDER : undefined }}>
      <UnstyledButton
        onClick={() => onSort(sortKey)}
        style={{ width: "100%", display: "block", font: "inherit" }}
      >
        <Group
          gap={4}
          wrap="nowrap"
          align="flex-start"
          justify={numeric ? "flex-end" : "flex-start"}
        >
          <ThLabel
            prefix={prefix}
            label={label}
            unit={unit}
            active={active}
            numeric={numeric}
          />
          <Icon
            size={14}
            color={
              active
                ? "var(--mantine-color-relife-7)"
                : "var(--mantine-color-gray-5)"
            }
          />
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
}

export type { RowVm };
