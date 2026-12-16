import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Loader,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { IconAlertTriangle, IconCurrencyEuro } from "@tabler/icons-react";
import type { ConceptId } from "../../../../constants/relifeConcepts";
import { PACKAGE_SELECTION_MAX } from "../../constants";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";
import { unpricedMeasuresMessage } from "../../../../services/packageCostLookup";
import { hasMaintainedMeasure } from "../../../../services/renovationActions";
import { checkCapexPerSqm } from "../../../../utils/inputSanityChecks";
import {
  ConceptLabel,
  ErrorAlert,
  MeasureCostTable,
} from "../../../../components/shared";
import { browserNumberSeparators } from "../../../../utils/formatters";

/** Outline "Estimated" tag used to mark an auto-filled cost. */
function EstimatedTag() {
  return (
    <Tooltip label="Edit to override.">
      <Badge color="blue" variant="outline" size="xs">
        Estimated
      </Badge>
    </Tooltip>
  );
}

/** A single labelled cost input; shared by the CAPEX and maintenance fields. */
function PackageCostField(props: {
  conceptId: ConceptId;
  value: number | null;
  onChange: (value: number | null) => void;
  step: number;
  placeholder: string;
  error?: string;
  suffix?: string;
  autoEstimated?: boolean;
  disabled?: boolean;
}) {
  return (
    <NumberInput
      label={
        <Group gap="xs">
          <ConceptLabel conceptId={props.conceptId} />
          {props.autoEstimated && <EstimatedTag />}
        </Group>
      }
      placeholder={props.placeholder}
      value={props.value ?? ""}
      onChange={(value) =>
        props.onChange(typeof value === "number" ? value : null)
      }
      min={0}
      step={props.step}
      leftSection={<IconCurrencyEuro size={16} />}
      suffix={props.suffix}
      error={props.error}
      disabled={props.disabled}
      {...browserNumberSeparators}
    />
  );
}

interface PackageSelectorProps {
  /** Package ids whose cost estimate is currently in flight. */
  estimatingIds: ReadonlySet<string>;
  /** Per-package estimation error messages, keyed by package id. */
  errorsById: Readonly<Record<string, string>>;
  /** Re-run a package's estimate after a failure. */
  retry: (packageId: string) => void;
}

export function PackageSelector({
  estimatingIds,
  errorsById,
  retry,
}: PackageSelectorProps) {
  const { state, dispatch } = useHomeAssistant();
  const { renovation } = useHomeAssistantServices();
  const { suggestedPackages, selectedPackageIds, packageFinancialInputs } =
    state;
  const floorArea = state.building.floorArea;
  const selectionLimitReached =
    selectedPackageIds.length >= PACKAGE_SELECTION_MAX;

  return (
    <Stack gap="sm">
      <Title order={5}>Renovation options to compare</Title>
      <Text size="sm" c="dimmed">
        Choose up to {PACKAGE_SELECTION_MAX} options for the results comparison.
      </Text>

      {selectionLimitReached && (
        <Alert variant="light" color="blue">
          Deselect one to choose another.
        </Alert>
      )}

      {suggestedPackages.map((pkg) => {
        const isSelected = selectedPackageIds.includes(pkg.id);
        const isDisabled = !isSelected && selectionLimitReached;
        const packageInput = packageFinancialInputs[pkg.id];
        const capex = packageInput?.capex ?? null;
        const maintenanceCost = packageInput?.annualMaintenanceCost ?? null;
        const capexAutoEstimated = packageInput?.capexAutoEstimated ?? false;
        const opexAutoEstimated = packageInput?.opexAutoEstimated ?? false;
        const isEstimating = estimatingIds.has(pkg.id);
        // Named until the user enters the investment the lookup could not total.
        const unpricedMeasureIds =
          isSelected && capex === null
            ? (packageInput?.unpricedMeasureIds ?? [])
            : [];
        // Rows explain the estimate only; a typed cost has no such basis.
        const measureCosts =
          isSelected && (capexAutoEstimated || unpricedMeasureIds.length > 0)
            ? packageInput?.measureCosts
            : undefined;
        const estimateError = errorsById[pkg.id];
        const capexWarning =
          isSelected &&
          capex !== null &&
          floorArea !== null &&
          floorArea > 0 &&
          capex > 0
            ? checkCapexPerSqm(capex, floorArea)
            : { warning: false, message: "" };

        return (
          <Card
            key={pkg.id}
            withBorder
            radius="md"
            p="md"
            bg={isSelected ? "green.0" : "gray.0"}
          >
            <Stack gap="md">
              <Group justify="space-between" align="flex-start">
                <Box>
                  <Group gap="xs" mb={4}>
                    <Text fw={600}>{pkg.label}</Text>
                    <Badge
                      color={isSelected ? "green" : "gray"}
                      variant={isSelected ? "filled" : "light"}
                    >
                      {isSelected ? "Selected" : "Available"}
                    </Badge>
                  </Group>
                  {!measureCosts && (
                    <Text size="sm">
                      Included measures:{" "}
                      {pkg.measureIds
                        .map(
                          (measureId) => renovation.getMeasure(measureId)?.name,
                        )
                        .join(", ")}
                    </Text>
                  )}
                </Box>

                <Button
                  variant={isSelected ? "light" : "outline"}
                  color={isSelected ? "green" : "gray"}
                  onClick={() =>
                    dispatch({ type: "TOGGLE_PACKAGE", packageId: pkg.id })
                  }
                  disabled={isDisabled}
                >
                  {isSelected ? "Remove" : "Select"}
                </Button>
              </Group>

              {measureCosts && (
                <MeasureCostTable
                  rows={measureCosts}
                  measureName={(measureId) =>
                    renovation.getMeasure(measureId)?.name ?? measureId
                  }
                />
              )}

              {isSelected && (
                <Stack gap="sm">
                  {isEstimating && (
                    <Group gap="xs" py="xs">
                      <Loader size="sm" />
                      <Text size="sm" c="dimmed">
                        Estimating costs…
                      </Text>
                    </Group>
                  )}

                  <SimpleGrid cols={2}>
                    <PackageCostField
                      conceptId="investment"
                      value={capex}
                      autoEstimated={capexAutoEstimated}
                      disabled={isEstimating}
                      onChange={(value) =>
                        dispatch({
                          type: "SET_PACKAGE_FINANCIAL_INPUT",
                          packageId: pkg.id,
                          field: "capex",
                          value,
                        })
                      }
                      step={1000}
                      placeholder="e.g. 25000"
                      error={
                        capex === null || capex <= 0
                          ? "Enter a positive value."
                          : undefined
                      }
                    />

                    {hasMaintainedMeasure(pkg.measureIds) && (
                      <PackageCostField
                        conceptId="annual-maintenance-cost"
                        value={maintenanceCost}
                        autoEstimated={opexAutoEstimated}
                        disabled={isEstimating}
                        onChange={(value) =>
                          dispatch({
                            type: "SET_PACKAGE_FINANCIAL_INPUT",
                            packageId: pkg.id,
                            field: "annualMaintenanceCost",
                            value,
                          })
                        }
                        step={100}
                        placeholder="e.g. 500"
                        suffix="/year"
                        error={
                          maintenanceCost === null || maintenanceCost < 0
                            ? "Enter zero or a positive value."
                            : undefined
                        }
                      />
                    )}
                  </SimpleGrid>

                  {estimateError && (
                    <ErrorAlert
                      color="yellow"
                      title="We couldn't estimate the costs"
                      error="Enter the values yourself or try again."
                      details={estimateError}
                      onRetry={() => retry(pkg.id)}
                    />
                  )}

                  {unpricedMeasureIds.length > 0 && (
                    <Alert
                      color="yellow"
                      icon={<IconAlertTriangle size={16} />}
                      variant="light"
                    >
                      {unpricedMeasuresMessage(
                        unpricedMeasureIds.map(
                          (measureId) =>
                            renovation.getMeasure(measureId)?.name ?? measureId,
                        ),
                      )}
                    </Alert>
                  )}

                  {capexWarning.warning && (
                    <Alert
                      color="yellow"
                      icon={<IconAlertTriangle size={16} />}
                      variant="light"
                    >
                      {capexWarning.message}
                    </Alert>
                  )}
                </Stack>
              )}
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}
