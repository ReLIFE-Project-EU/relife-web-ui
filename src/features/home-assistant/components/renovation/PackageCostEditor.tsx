import {
  ActionIcon,
  Alert,
  Badge,
  Card,
  Collapse,
  Group,
  Loader,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconChevronRight,
  IconCurrencyEuro,
} from "@tabler/icons-react";
import { useState } from "react";
import { ConceptLabel, ErrorAlert } from "../../../../components/shared";
import {
  formatQuantity,
  formatUnitPrice,
} from "../../../../components/shared/measureCostFormat";
import { MeasurePriceDetailsPanel } from "../../../../components/shared/MeasurePriceDetailsPanel";
import {
  costSourceLabels,
  priceDetailLabels,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import { unpricedMeasuresMessage } from "../../../../services/packageCostLookup";
import { hasMaintainedMeasure } from "../../../../services/renovationActions";
import type {
  MeasureCost,
  RenovationMeasureId,
  RenovationPackage,
} from "../../../../types/renovation";
import { browserNumberSeparators } from "../../../../utils/formatters";
import { checkCapexPerSqm } from "../../../../utils/inputSanityChecks";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";
import type { PackageCostEstimation } from "../../hooks/usePackageCostEstimation";
import {
  hasAssessableCosts,
  measureEstimate,
  resolveMeasureCosts,
  resolvePackageCosts,
  unpricedMeasures,
  type CostField,
  type CostSource,
  type ResolvedAmount,
} from "../../services/packageCosts";

const SOURCE_COLORS: Record<CostSource, string> = {
  user: "green",
  estimate: "blue",
  mixed: "gray",
};

const FIELDS: Record<
  CostField,
  { conceptId: ConceptId; step: number; suffix?: string }
> = {
  investment: { conceptId: "investment", step: 1000 },
  annualMaintenance: {
    conceptId: "annual-maintenance-cost",
    step: 100,
    suffix: "/year",
  },
};

interface CostInputProps {
  field: CostField;
  amount: ResolvedAmount;
  /** Null when the user empties the field. */
  onChange: (value: number | null) => void;
  error?: string;
}

/** An amount with its source; emptying it falls back to the estimate. */
function CostInput({ field, amount, onChange, error }: CostInputProps) {
  const { conceptId, step, suffix } = FIELDS[field];
  // Holds an emptied field while it is focused, so the estimate does not
  // reappear under the cursor.
  const [isEmptied, setIsEmptied] = useState(false);

  return (
    <NumberInput
      label={
        <Group gap="xs">
          <ConceptLabel conceptId={conceptId} />
          {amount.source && (
            <Badge
              color={SOURCE_COLORS[amount.source]}
              variant="outline"
              size="xs"
            >
              {costSourceLabels[amount.source]}
            </Badge>
          )}
        </Group>
      }
      value={isEmptied ? "" : (amount.value ?? "")}
      onChange={(value) => {
        setIsEmptied(value === "");
        if (typeof value === "number") onChange(value);
      }}
      onBlur={() => {
        if (isEmptied) onChange(null);
        setIsEmptied(false);
      }}
      min={0}
      allowNegative={false}
      allowDecimal={false}
      step={step}
      leftSection={<IconCurrencyEuro size={16} />}
      suffix={suffix}
      error={error}
      {...browserNumberSeparators}
    />
  );
}

interface MeasureCostCardProps {
  measureId: RenovationMeasureId;
  name: string;
}

function MeasureCostCard({ measureId, name }: MeasureCostCardProps) {
  const { state, dispatch } = useHomeAssistant();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const costs = resolveMeasureCosts(measureId, state);
  // Details explain the estimate only; a typed cost has no such basis.
  const estimate: MeasureCost | undefined =
    costs.investment.source === "estimate"
      ? measureEstimate(measureId, state)
      : undefined;
  const unit = estimate?.unit ?? null;
  const priceDetails = unit === null ? undefined : estimate?.priceDetails;
  const quantity = estimate && formatQuantity(estimate);
  const ToggleIcon = detailsOpen ? IconChevronDown : IconChevronRight;

  const setQuote = (field: CostField) => (value: number | null) =>
    dispatch({ type: "SET_MEASURE_QUOTE", measureId, field, value });

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="sm">
        <Group gap="xs">
          {priceDetails && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label={
                detailsOpen ? priceDetailLabels.hide : priceDetailLabels.show
              }
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              <ToggleIcon size={16} />
            </ActionIcon>
          )}
          <Text fw={600}>{name}</Text>
          {quantity && estimate?.unitPrice != null && unit !== null && (
            <Text size="sm" c="dimmed">
              {quantity} ×{" "}
              {formatUnitPrice(estimate.unitPrice, unit, measureId)}
            </Text>
          )}
        </Group>

        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <CostInput
            field="investment"
            amount={costs.investment}
            onChange={setQuote("investment")}
          />
          {hasMaintainedMeasure([measureId]) && (
            <CostInput
              field="annualMaintenance"
              amount={costs.annualMaintenance}
              onChange={setQuote("annualMaintenance")}
            />
          )}
        </SimpleGrid>

        {priceDetails && unit !== null && (
          <Collapse in={detailsOpen}>
            <MeasurePriceDetailsPanel
              details={priceDetails}
              formatUnitPrice={(unitPrice) =>
                formatUnitPrice(unitPrice, unit, measureId)
              }
            />
          </Collapse>
        )}
      </Stack>
    </Card>
  );
}

interface PackageCostCardProps {
  pkg: RenovationPackage;
  estimateError: string | undefined;
  onRetry: () => void;
}

function PackageCostCard({
  pkg,
  estimateError,
  onRetry,
}: PackageCostCardProps) {
  const { state, dispatch } = useHomeAssistant();
  const floorArea = state.building.floorArea;

  const costs = resolvePackageCosts(pkg, state);
  const { investment, annualMaintenance } = costs;
  const investmentWarning =
    investment.value !== null && floorArea !== null
      ? checkCapexPerSqm(investment.value, floorArea)
      : { warning: false, message: "" };

  const setQuote = (field: CostField) => (value: number | null) =>
    dispatch({ type: "SET_PACKAGE_QUOTE", packageId: pkg.id, field, value });

  return (
    <Card withBorder radius="md" p="md" bg="green.0">
      <Stack gap="sm">
        <Text fw={600}>{pkg.label}</Text>

        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <CostInput
            field="investment"
            amount={investment}
            onChange={setQuote("investment")}
            error={
              investment.value === null || investment.value <= 0
                ? "Enter a positive value."
                : undefined
            }
          />
          <CostInput
            field="annualMaintenance"
            amount={annualMaintenance}
            onChange={setQuote("annualMaintenance")}
            error={
              annualMaintenance.value === null
                ? "Enter zero or a positive value."
                : undefined
            }
          />
        </SimpleGrid>

        {estimateError && !hasAssessableCosts(costs) && (
          <ErrorAlert
            color="yellow"
            title="We couldn't estimate the costs"
            error="Enter the values yourself or try again."
            details={estimateError}
            onRetry={onRetry}
          />
        )}

        {investmentWarning.warning && (
          <Alert
            color="yellow"
            icon={<IconAlertTriangle size={16} />}
            variant="light"
          >
            {investmentWarning.message}
          </Alert>
        )}
      </Stack>
    </Card>
  );
}

interface PackageCostEditorProps extends PackageCostEstimation {
  selectedPackages: RenovationPackage[];
}

/** Costs of the selected packages: one card per measure, then one per package. */
export function PackageCostEditor({
  selectedPackages,
  estimatingIds,
  errorsById,
  retry,
}: PackageCostEditorProps) {
  const { state, dispatch } = useHomeAssistant();
  const { renovation } = useHomeAssistantServices();

  if (selectedPackages.length === 0) return null;

  const measureIds = [
    ...new Set(selectedPackages.flatMap((pkg) => pkg.measureIds)),
  ];
  const measureName = (measureId: RenovationMeasureId) =>
    renovation.getMeasure(measureId)?.name ?? measureId;
  // Named until the user enters the investment the lookup could not price.
  const unpricedMeasureIds = unpricedMeasures(measureIds, state);

  return (
    <Stack gap="sm">
      <Title order={5}>Renovation costs</Title>

      {state.quotesNeedReview && (
        <Alert
          color="yellow"
          variant="light"
          icon={<IconAlertTriangle size={16} />}
          withCloseButton
          closeButtonLabel="Dismiss"
          onClose={() => dispatch({ type: "DISMISS_QUOTE_REVIEW" })}
        >
          Your home changed. Check the costs you entered.
        </Alert>
      )}

      {estimatingIds.size > 0 && (
        <Group gap="xs">
          <Loader size="sm" />
          <Text size="sm" c="dimmed">
            Estimating costs…
          </Text>
        </Group>
      )}

      {measureIds.map((measureId) => (
        <MeasureCostCard
          key={measureId}
          measureId={measureId}
          name={measureName(measureId)}
        />
      ))}

      {unpricedMeasureIds.length > 0 && (
        <Alert
          color="yellow"
          icon={<IconAlertTriangle size={16} />}
          variant="light"
        >
          {unpricedMeasuresMessage(unpricedMeasureIds.map(measureName))}
        </Alert>
      )}

      {selectedPackages.map((pkg) => (
        <PackageCostCard
          key={pkg.id}
          pkg={pkg}
          estimateError={errorsById[pkg.id]}
          onRetry={() => retry(pkg.id)}
        />
      ))}
    </Stack>
  );
}
