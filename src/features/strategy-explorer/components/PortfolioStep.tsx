import { useEffect, useMemo, useState } from "react";
import { Badge, Box, Button, Group, Stack, Text, Title } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { relifeConcepts } from "../../../constants/relifeConcepts";
import { ErrorAlert } from "../../../components/shared/ErrorAlert";
import { StepNavigation } from "../../../components/shared/StepNavigation";
import {
  DEFAULT_FLAT_FLOOR_AREA,
  isApartmentLikeCategory,
} from "../../../constants/buildingFormOptions";
import {
  buildArchetypeSelectionLabels,
  formatArchetypeCategoryLabel,
  getArchetypeSelectionLabel,
} from "../../../utils/archetypeLabels";
import { getCountryDisplayName } from "../../../utils/countries";
import { formatNumber } from "../../../utils/formatters";
import {
  useRSEAvailableArchetypes,
  useStrategyExplorer,
} from "../hooks/useStrategyExplorer";
import { rseForecastingCacheService } from "../services/rseForecastingCacheService";
import type { RSEArchetypeRef, RSEPortfolioDefinition } from "../types";
import { ArchetypeDetailsPanel } from "./portfolio/ArchetypeDetailsPanel";
import {
  ArchetypeRowCard,
  type PortfolioRow,
} from "./portfolio/ArchetypeRowCard";
import classes from "./StrategySteps.module.css";

export function PortfolioStep() {
  const { dispatch } = useStrategyExplorer();
  const availableArchetypes = useRSEAvailableArchetypes();
  const [rows, setRows] = useState<PortfolioRow[]>([
    { id: 1, country: "", category: "", name: "", buildingCount: "" },
  ]);
  const [validationError, setValidationError] = useState<string | null>(null);
  // Archetypes with at least one published cache entry. `null` while loading
  // or when coverage could not be determined — annotation is advisory only;
  // the post-run "excluded combinations" alert remains the safety net.
  const [cachedArchetypeKeys, setCachedArchetypeKeys] =
    useState<Set<string> | null>(null);

  useEffect(() => {
    let cancelled = false;

    rseForecastingCacheService
      .listCachedArchetypes()
      .then((refs) => {
        if (!cancelled) {
          setCachedArchetypeKeys(new Set(refs.map(archetypeKey)));
        }
      })
      .catch((error: unknown) => {
        console.warn(
          "RSE cache coverage could not be loaded; archetype availability will only be reported after running the analysis.",
          error,
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const countries = useMemo(() => {
    const set = new Set(availableArchetypes.map((a) => a.country));
    return Array.from(set)
      .map((country) => ({
        value: country,
        label: getCountryDisplayName(country) ?? country,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }, [availableArchetypes]);

  const archetypeSelectionLabels = useMemo(
    () => buildArchetypeSelectionLabels(availableArchetypes),
    [availableArchetypes],
  );

  const getCategories = (country: string) => {
    const set = new Set(
      availableArchetypes
        .filter((a) => a.country === country)
        .map((a) => a.category),
    );
    return Array.from(set)
      .map((category) => ({
        value: category,
        label: formatArchetypeCategoryLabel(category),
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
  };

  const getArchetypeOptions = (country: string, category: string) => {
    return availableArchetypes
      .filter((a) => a.country === country && a.category === category)
      .map((archetype) => {
        const label = getArchetypeSelectionLabel(
          archetype,
          archetypeSelectionLabels,
        );
        const uncached =
          cachedArchetypeKeys !== null &&
          !cachedArchetypeKeys.has(archetypeKey(archetype));

        return {
          value: archetype.name,
          label: uncached ? `${label} — no results` : label,
          disabled: uncached,
        };
      })
      .sort((left, right) => left.label.localeCompare(right.label));
  };

  const findSelectedArchetype = (
    row: PortfolioRow,
  ): RSEArchetypeRef | undefined => {
    return availableArchetypes.find(
      (archetype) =>
        archetype.country === row.country &&
        archetype.category === row.category &&
        archetype.name === row.name,
    );
  };

  // Keeps the summary strip in step with the form while it is being filled.
  const commitRows = (next: PortfolioRow[]) => {
    setRows(next);
    setValidationError(null);
    dispatch({
      type: "SET_PORTFOLIO",
      portfolio: { selections: next.filter(isRowReady).map(toSelection) },
    });
  };

  const updateRow = (id: number, partial: Partial<PortfolioRow>) => {
    commitRows(
      rows.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, ...partial };
        if ("country" in partial) {
          updated.category = "";
          updated.name = "";
        }
        if ("category" in partial) {
          updated.name = "";
        }
        if ("country" in partial || "category" in partial) {
          updated.unitFloorArea = isApartmentLikeCategory(updated.category)
            ? DEFAULT_FLAT_FLOOR_AREA
            : undefined;
        }
        return updated;
      }),
    );
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        country: "",
        category: "",
        name: "",
        buildingCount: "",
      },
    ]);
  };

  const removeRow = (id: number) => {
    commitRows(rows.filter((row) => row.id !== id));
  };

  const validate = (): RSEPortfolioDefinition | null => {
    if (rows.length === 0) {
      setValidationError("Add at least one archetype.");
      return null;
    }

    const selections: RSEPortfolioDefinition["selections"] = [];
    const seen = new Set<string>();

    for (const row of rows) {
      if (!row.country || !row.category || !row.name) {
        setValidationError("Complete the archetype selection for every row.");
        return null;
      }
      if (
        row.buildingCount === "" ||
        row.buildingCount <= 0 ||
        !Number.isInteger(row.buildingCount)
      ) {
        setValidationError("Dwelling counts must be positive whole numbers.");
        return null;
      }
      const isDwellingRow = isApartmentLikeCategory(row.category);
      if (
        isDwellingRow &&
        (typeof row.unitFloorArea !== "number" || row.unitFloorArea <= 0)
      ) {
        setValidationError("Dwelling floor areas must be positive numbers.");
        return null;
      }

      const key = `${row.country}\u001f${row.category}\u001f${row.name}`;
      if (seen.has(key)) {
        setValidationError("Each archetype can only be selected once.");
        return null;
      }
      seen.add(key);

      selections.push({
        archetype: {
          country: row.country,
          category: row.category,
          name: row.name,
        },
        buildingCount: row.buildingCount,
        ...(isDwellingRow && typeof row.unitFloorArea === "number"
          ? { unitFloorArea: row.unitFloorArea }
          : {}),
      });
    }

    return { selections };
  };

  const handleNext = () => {
    const portfolio = validate();
    if (portfolio) {
      dispatch({ type: "SET_PORTFOLIO", portfolio });
      dispatch({ type: "SET_STEP", step: 1 });
    }
  };

  const completedSelections = rows.filter(
    (row) => row.country && row.category && row.name,
  ).length;
  const totalBuildings = rows.reduce(
    (sum, row) =>
      sum + (typeof row.buildingCount === "number" ? row.buildingCount : 0),
    0,
  );

  return (
    <Stack gap="xl">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Box>
          <Title order={2} mb="xs">
            Building portfolio
          </Title>
          <Text c="dimmed" size="sm">
            Add reference archetypes and the number of{" "}
            {relifeConcepts["modeled-property"].unit} each represents.
          </Text>
        </Box>
        {completedSelections > 0 ? (
          <Badge variant="light" color="relife.7" size="lg" radius="sm">
            {completedSelections}{" "}
            {completedSelections === 1 ? "archetype" : "archetypes"} ·{" "}
            {formatNumber(totalBuildings)}{" "}
            {totalBuildings === 1
              ? "property"
              : relifeConcepts["modeled-property"].unit}
          </Badge>
        ) : null}
      </Group>

      <ErrorAlert error={validationError} />

      <Stack gap="md">
        {rows.map((row, index) => {
          const selectedArchetype = findSelectedArchetype(row);

          return (
            <ArchetypeRowCard
              key={row.id}
              row={row}
              index={index}
              countryOptions={countries}
              categoryOptions={getCategories(row.country)}
              archetypeOptions={getArchetypeOptions(row.country, row.category)}
              selectedArchetype={selectedArchetype}
              selectedLabel={
                selectedArchetype
                  ? getArchetypeSelectionLabel(
                      selectedArchetype,
                      archetypeSelectionLabels,
                    )
                  : undefined
              }
              canRemove={rows.length > 1}
              onChange={(partial) => updateRow(row.id, partial)}
              onRemove={() => removeRow(row.id)}
            >
              {selectedArchetype ? (
                <ArchetypeDetailsPanel
                  key={archetypeKey(selectedArchetype)}
                  archetype={selectedArchetype}
                  unitFloorArea={row.unitFloorArea}
                  onUnitFloorAreaChange={(value) =>
                    updateRow(row.id, { unitFloorArea: value })
                  }
                />
              ) : null}
            </ArchetypeRowCard>
          );
        })}

        <Button
          variant="subtle"
          color="relife.7"
          fullWidth
          h={48}
          radius="md"
          leftSection={<IconPlus size={16} />}
          onClick={addRow}
          className={classes.addButton}
        >
          Add another archetype
        </Button>
      </Stack>

      <StepNavigation
        currentStep={0}
        totalSteps={4}
        onNext={handleNext}
        nextLabel="Choose goal"
        primaryDisabled={!rows.every(isRowReady)}
        hint={
          rows.every(isRowReady)
            ? null
            : "Each row needs a country, a building type, an archetype and a number of properties."
        }
      />
    </Stack>
  );
}

function isRowReady(row: PortfolioRow): boolean {
  return (
    Boolean(row.country && row.category && row.name) &&
    typeof row.buildingCount === "number" &&
    Number.isInteger(row.buildingCount) &&
    row.buildingCount > 0 &&
    (!isApartmentLikeCategory(row.category) ||
      (typeof row.unitFloorArea === "number" && row.unitFloorArea > 0))
  );
}

function toSelection(
  row: PortfolioRow,
): RSEPortfolioDefinition["selections"][number] {
  return {
    archetype: { country: row.country, category: row.category, name: row.name },
    buildingCount: row.buildingCount as number,
    ...(isApartmentLikeCategory(row.category) &&
    typeof row.unitFloorArea === "number"
      ? { unitFloorArea: row.unitFloorArea }
      : {}),
  };
}

function archetypeKey(archetype: RSEArchetypeRef): string {
  return [archetype.country, archetype.category, archetype.name].join("\u001f");
}
