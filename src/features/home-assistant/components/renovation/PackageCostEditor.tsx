import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Box,
  Card,
  Collapse,
  Grid,
  Group,
  Loader,
  NumberInput,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconChevronUp,
  IconCurrencyEuro,
  IconPencil,
  IconRestore,
} from "@tabler/icons-react";
import { useState } from "react";
import { ConceptLabel, ErrorAlert } from "../../../../components/shared";
import {
  formatQuantity,
  formatUnitPrice,
} from "../../../../components/shared/measureCostFormat";
import { MeasurePriceDetailsPanel } from "../../../../components/shared/MeasurePriceDetailsPanel";
import { MetricEyebrow } from "../../../../components/shared/MetricEyebrow";
import {
  costSourceLabels,
  priceDetailLabels,
  relifeConcepts,
  type ConceptId,
} from "../../../../constants/relifeConcepts";
import { unpricedMeasuresMessage } from "../../../../services/packageCostLookup";
import { hasMaintainedMeasure } from "../../../../services/renovationActions";
import type {
  MeasureCost,
  RenovationMeasureId,
  RenovationPackage,
} from "../../../../types/renovation";
import {
  browserNumberSeparators,
  formatCurrency,
} from "../../../../utils/formatters";
import { checkCapexPerSqm } from "../../../../utils/inputSanityChecks";
import { getMeasureIcon } from "../../../../utils/measureIcons";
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
import { packageMeasuresLine } from "./packageSelection";

const SOURCE_COLORS: Record<CostSource, string> = {
  user: "green",
  estimate: "blue",
  mixed: "gray",
};

const FIELDS: Record<CostField, { conceptId: ConceptId; step: number }> = {
  investment: { conceptId: "investment", step: 1000 },
  annualMaintenance: { conceptId: "annual-maintenance-cost", step: 100 },
};

/** Name column, then one column per amount; stacked below `sm`. */
const NAME_SPAN = { base: 12, sm: 4, lg: 6 };
const AMOUNT_SPAN = { base: 12, xs: 6, sm: 4, lg: 3 };
/** Room inside an amount field for its source badge, and its reset button. */
const SOURCE_SECTION_WIDTH = 88;
const RESETTABLE_SECTION_WIDTH = 120;

const RESET_LABEL = "Use the estimate";
const OWN_TOTAL_LABEL = "Enter your own total";

/** Who supplied an amount: the one place this editor uses colour. */
function SourceBadge({ source }: { source: CostSource }) {
  return (
    <Badge color={SOURCE_COLORS[source]} variant="light" size="sm" tt="none">
      {costSourceLabels[source]}
    </Badge>
  );
}

interface CostInputProps {
  field: CostField;
  /** The measure or package the amount belongs to. */
  owner: string;
  amount: ResolvedAmount;
  /** Null when the user empties the field. */
  onChange: (value: number | null) => void;
  /** Shows a button that drops the typed amount. */
  onReset?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  error?: string;
}

/** An amount with its source; emptying it falls back to the estimate. */
function CostInput({
  field,
  owner,
  amount,
  onChange,
  onReset,
  onBlur,
  autoFocus,
  error,
}: CostInputProps) {
  const { conceptId, step } = FIELDS[field];
  // Holds an emptied field while it is focused, so the estimate does not
  // reappear under the cursor.
  const [isEmptied, setIsEmptied] = useState(false);

  return (
    <NumberInput
      size="sm"
      // The column header names the field from `sm` up.
      label={<ConceptLabel conceptId={conceptId} size="xs" />}
      labelProps={{ hiddenFrom: "sm" }}
      aria-label={`${owner}: ${relifeConcepts[conceptId].label}`}
      value={isEmptied ? "" : (amount.value ?? "")}
      onChange={(value) => {
        setIsEmptied(value === "");
        if (typeof value === "number") onChange(value);
      }}
      onBlur={() => {
        if (isEmptied) onChange(null);
        setIsEmptied(false);
        onBlur?.();
      }}
      autoFocus={autoFocus}
      min={0}
      allowNegative={false}
      allowDecimal={false}
      step={step}
      hideControls
      leftSection={<IconCurrencyEuro size={16} />}
      rightSection={
        amount.source && (
          <Group gap={4} wrap="nowrap">
            <SourceBadge source={amount.source} />
            {onReset && (
              <Tooltip label={RESET_LABEL}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label={RESET_LABEL}
                  // Keeps focus in the field so its blur does not race the reset.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={onReset}
                >
                  <IconRestore size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </Group>
        )
      }
      rightSectionWidth={
        amount.source
          ? onReset
            ? RESETTABLE_SECTION_WIDTH
            : SOURCE_SECTION_WIDTH
          : undefined
      }
      rightSectionPointerEvents={onReset ? "all" : "none"}
      error={error}
      {...browserNumberSeparators}
    />
  );
}

interface MeasureCostRowProps {
  measureId: RenovationMeasureId;
  name: string;
  isEstimating: boolean;
  fields: readonly CostField[];
}

function MeasureCostRow({
  measureId,
  name,
  isEstimating,
  fields,
}: MeasureCostRowProps) {
  const { state, dispatch } = useHomeAssistant();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const costs = resolveMeasureCosts(measureId, state);
  const showsInvestment = fields.includes("investment");
  // Details explain the estimate only; a typed cost has no such basis.
  const estimate: MeasureCost | undefined =
    showsInvestment && costs.investment.source === "estimate"
      ? measureEstimate(measureId, state)
      : undefined;
  const unit = estimate?.unit ?? null;
  const priceDetails = unit === null ? undefined : estimate?.priceDetails;
  const quantity = estimate && formatQuantity(estimate);
  const ToggleIcon = detailsOpen ? IconChevronUp : IconChevronDown;

  const setQuote = (field: CostField) => (value: number | null) =>
    dispatch({ type: "SET_MEASURE_QUOTE", measureId, field, value });

  const amountCell = (field: CostField) => {
    const amount = costs[field];
    if (amount.value === null && isEstimating) return <Skeleton h={36} />;
    return (
      <CostInput
        field={field}
        owner={name}
        amount={amount}
        onChange={setQuote(field)}
        onReset={
          amount.source === "user" ? () => setQuote(field)(null) : undefined
        }
      />
    );
  };

  return (
    <Box>
      <Grid gutter="sm" align="center">
        <Grid.Col span={NAME_SPAN}>
          <Group gap="sm" wrap="nowrap">
            <ThemeIcon variant="transparent" color="gray.7" size="md">
              {getMeasureIcon(measureId)}
            </ThemeIcon>
            <Box miw={0}>
              <Text fw={600} size="sm">
                {name}
              </Text>
              {quantity && estimate?.unitPrice != null && unit !== null && (
                <Text size="xs" c="dimmed">
                  {quantity} ×{" "}
                  {formatUnitPrice(estimate.unitPrice, unit, measureId)}
                </Text>
              )}
              {priceDetails && (
                <Anchor
                  component="button"
                  type="button"
                  size="xs"
                  c="gray.7"
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen((open) => !open)}
                >
                  <Group gap={2} wrap="nowrap" component="span">
                    {detailsOpen
                      ? priceDetailLabels.hide
                      : priceDetailLabels.show}
                    <ToggleIcon size={12} aria-hidden />
                  </Group>
                </Anchor>
              )}
            </Box>
          </Group>
        </Grid.Col>
        {showsInvestment && (
          <Grid.Col span={AMOUNT_SPAN}>{amountCell("investment")}</Grid.Col>
        )}
        {hasMaintainedMeasure([measureId]) && (
          <Grid.Col span={AMOUNT_SPAN}>
            {amountCell("annualMaintenance")}
          </Grid.Col>
        )}
      </Grid>

      {priceDetails && unit !== null && (
        <Collapse in={detailsOpen}>
          <Box pt="sm">
            <MeasurePriceDetailsPanel
              details={priceDetails}
              formatUnitPrice={(unitPrice) =>
                formatUnitPrice(unitPrice, unit, measureId)
              }
            />
          </Box>
        </Collapse>
      )}
    </Box>
  );
}

interface PackageTotalProps {
  field: CostField;
  owner: string;
  amount: ResolvedAmount;
  /** Whether the user typed this total for the whole package. */
  hasQuote: boolean;
  isEstimating: boolean;
  onChange: (value: number | null) => void;
  error?: string;
}

/** The sum of the package's measures until the user types their own total. */
function PackageTotal({
  field,
  owner,
  amount,
  hasQuote,
  isEstimating,
  onChange,
  error,
}: PackageTotalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { conceptId } = FIELDS[field];

  if (amount.value === null && isEstimating) return <Skeleton h={36} />;

  // A missing total is asked for outright: nothing can be summed yet.
  if (hasQuote || isEditing || amount.value === null) {
    return (
      <CostInput
        field={field}
        owner={owner}
        amount={amount}
        onChange={onChange}
        onReset={hasQuote ? () => onChange(null) : undefined}
        onBlur={() => setIsEditing(false)}
        autoFocus={isEditing}
        error={error}
      />
    );
  }

  return (
    <Box>
      <Box hiddenFrom="sm">
        <ConceptLabel conceptId={conceptId} size="xs" />
      </Box>
      <Group gap="xs" wrap="nowrap" mih={36}>
        <Text fw={700} style={{ fontVariantNumeric: "tabular-nums" }}>
          {formatCurrency(amount.value)}
        </Text>
        {amount.source && <SourceBadge source={amount.source} />}
        <Tooltip label={OWN_TOTAL_LABEL}>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label={`${owner}: ${OWN_TOTAL_LABEL} (${relifeConcepts[conceptId].label})`}
            onClick={() => setIsEditing(true)}
          >
            <IconPencil size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Box>
  );
}

interface PackageCostRowProps {
  pkg: RenovationPackage;
  measuresLine: string | undefined;
  isEstimating: boolean;
  estimateError: string | undefined;
  onRetry: () => void;
  fields: readonly CostField[];
}

function PackageCostRow({
  pkg,
  measuresLine,
  isEstimating,
  estimateError,
  onRetry,
  fields,
}: PackageCostRowProps) {
  const { state, dispatch } = useHomeAssistant();
  const floorArea = state.building.floorArea;

  const costs = resolvePackageCosts(pkg, state);
  const { investment, annualMaintenance } = costs;
  const quote = state.packageQuotes[pkg.id];
  const showsInvestment = fields.includes("investment");
  const investmentWarning =
    showsInvestment && investment.value !== null && floorArea !== null
      ? checkCapexPerSqm(investment.value, floorArea)
      : { warning: false, message: "" };

  const setQuote = (field: CostField) => (value: number | null) =>
    dispatch({ type: "SET_PACKAGE_QUOTE", packageId: pkg.id, field, value });

  return (
    <Stack gap="xs">
      <Grid gutter="sm" align="center">
        <Grid.Col span={NAME_SPAN}>
          <Text fw={600} size="sm">
            {pkg.label}
          </Text>
          {measuresLine && (
            <Text size="xs" c="dimmed">
              {measuresLine}
            </Text>
          )}
        </Grid.Col>
        {showsInvestment && (
          <Grid.Col span={AMOUNT_SPAN}>
            <PackageTotal
              field="investment"
              owner={pkg.label}
              amount={investment}
              hasQuote={quote?.investment !== undefined}
              isEstimating={isEstimating}
              onChange={setQuote("investment")}
              error={
                investment.value === null || investment.value <= 0
                  ? "Enter a positive value."
                  : undefined
              }
            />
          </Grid.Col>
        )}
        <Grid.Col span={AMOUNT_SPAN}>
          <PackageTotal
            field="annualMaintenance"
            owner={pkg.label}
            amount={annualMaintenance}
            hasQuote={quote?.annualMaintenance !== undefined}
            isEstimating={isEstimating}
            onChange={setQuote("annualMaintenance")}
            error={
              annualMaintenance.value === null
                ? "Enter zero or a positive value."
                : undefined
            }
          />
        </Grid.Col>
      </Grid>

      {estimateError && !hasAssessableCosts(costs, fields) && (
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
  );
}

/** Names the measure rows, and from `sm` up the amount columns. */
function ColumnHeadings({ fields }: { fields: readonly CostField[] }) {
  return (
    <Grid gutter="sm" align="end">
      <Grid.Col span={NAME_SPAN}>
        <MetricEyebrow>Measure</MetricEyebrow>
      </Grid.Col>
      {fields.map((field) => (
        <Grid.Col key={field} span={AMOUNT_SPAN} visibleFrom="sm">
          <ConceptLabel conceptId={FIELDS[field].conceptId} size="xs" />
        </Grid.Col>
      ))}
    </Grid>
  );
}

interface PackageCostEditorProps extends PackageCostEstimation {
  selectedPackages: RenovationPackage[];
  /** The amounts the chosen analysis needs. */
  fields: readonly CostField[];
}

/** Costs of the selected packages: one row per measure, then one per package. */
export function PackageCostEditor({
  selectedPackages,
  fields,
  estimatingIds,
  errorsById,
  retry,
}: PackageCostEditorProps) {
  const { state, dispatch } = useHomeAssistant();
  const { renovation } = useHomeAssistantServices();

  if (selectedPackages.length === 0) return null;

  const showsInvestment = fields.includes("investment");
  // Without the investment, a measure that needs no maintenance has no amount.
  const measureIds = [
    ...new Set(selectedPackages.flatMap((pkg) => pkg.measureIds)),
  ].filter((measureId) => showsInvestment || hasMaintainedMeasure([measureId]));
  const measureName = (measureId: RenovationMeasureId) =>
    renovation.getMeasure(measureId)?.name ?? measureId;
  // Named until the user enters the investment the lookup could not price.
  const unpricedMeasureIds = showsInvestment
    ? unpricedMeasures(measureIds, state)
    : [];
  const estimatingPackages = selectedPackages.filter((pkg) =>
    estimatingIds.has(pkg.id),
  );

  return (
    <Card withBorder radius="md" p="lg">
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Renovation costs</Title>
          {estimatingPackages.length > 0 && (
            <Group gap="xs">
              <Loader size="xs" />
              <Text size="sm" c="dimmed">
                Estimating costs…
              </Text>
            </Group>
          )}
        </Group>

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

        {measureIds.length > 0 && <ColumnHeadings fields={fields} />}

        {measureIds.map((measureId) => (
          <MeasureCostRow
            key={measureId}
            measureId={measureId}
            name={measureName(measureId)}
            isEstimating={estimatingPackages.some((pkg) =>
              pkg.measureIds.includes(measureId),
            )}
            fields={fields}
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
      </Stack>

      <Card.Section withBorder inheritPadding py="md" mt="lg">
        <Stack gap="md">
          <MetricEyebrow>Package total</MetricEyebrow>

          {selectedPackages.map((pkg) => (
            <PackageCostRow
              key={pkg.id}
              pkg={pkg}
              measuresLine={packageMeasuresLine(pkg, measureName)}
              isEstimating={estimatingIds.has(pkg.id)}
              estimateError={errorsById[pkg.id]}
              onRetry={() => retry(pkg.id)}
              fields={fields}
            />
          ))}
        </Stack>
      </Card.Section>
    </Card>
  );
}
