import { Anchor, Box, Group, Text } from "@mantine/core";
import { IconAlertTriangle, IconExternalLink } from "@tabler/icons-react";
import { Fragment, type ReactNode } from "react";
import {
  UNFAMILIAR_PRICING_LIMITATION_LABEL,
  UNFAMILIAR_PRICING_METHOD_LABEL,
  labelForCode,
  priceDetailLabels,
  pricingLimitationLabels,
  pricingMethodLabels,
} from "../../constants/relifeConcepts";
import type { MeasurePrice, MeasurePriceDetails } from "../../types/renovation";

const EMPTY_CELL = "—";

type PriceSource = Pick<MeasurePrice, "source" | "sourceUrl">;

/** Each source once, in the order the prices list them, with its first link. */
function distinctSources(prices: MeasurePrice[]): PriceSource[] {
  const urlBySource = new Map<string | null, string | undefined>();
  for (const { source, sourceUrl } of prices) {
    urlBySource.set(source, urlBySource.get(source) ?? sourceUrl);
  }
  return Array.from(urlBySource, ([source, sourceUrl]) => ({
    source,
    sourceUrl,
  }));
}

interface DetailRowProps {
  subject: string;
  children: ReactNode;
}

/** One labelled row of the details grid. */
function DetailRow({ subject, children }: DetailRowProps) {
  return (
    <>
      <Text size="xs" c="dimmed" lh="var(--mantine-line-height-sm)">
        {subject}
      </Text>
      <Text component="div" size="sm">
        {children}
      </Text>
    </>
  );
}

function SourceLink({ source, sourceUrl }: PriceSource) {
  const text = source ?? priceDetailLabels.unknownSource;
  if (!sourceUrl) return <div>{text}</div>;
  return (
    <div>
      <Anchor
        href={sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        inherit
      >
        {text}
        <IconExternalLink
          size={12}
          style={{ marginLeft: 4, verticalAlign: "middle" }}
          aria-hidden
        />
      </Anchor>
    </div>
  );
}

interface MeasurePriceDetailsPanelProps {
  details: MeasurePriceDetails;
  /** Formats a price in the unit of the measure it belongs to. */
  formatUnitPrice: (unitPrice: number) => string;
}

/** Pricing method, limitations, contributing prices and sources of one measure. */
export function MeasurePriceDetailsPanel({
  details,
  formatUnitPrice,
}: MeasurePriceDetailsPanelProps) {
  const limitations = details.limitations.map((code) =>
    labelForCode(pricingLimitationLabels, code),
  );
  const knownLimitations = limitations.filter((label) => label !== undefined);
  const hasUnfamiliarLimitation = knownLimitations.length < limitations.length;
  // A lone price without a material repeats the measure's own unit price.
  const namedPrices = details.prices.some((price) => price.material !== null)
    ? details.prices
    : [];

  return (
    <Box
      pl="md"
      style={{ borderLeft: "2px solid var(--mantine-color-gray-3)" }}
    >
      <Box
        style={{
          display: "grid",
          gridTemplateColumns: "max-content minmax(0, 1fr)",
          columnGap: "var(--mantine-spacing-md)",
          rowGap: "var(--mantine-spacing-xs)",
        }}
      >
        <DetailRow subject={priceDetailLabels.method}>
          {labelForCode(pricingMethodLabels, details.method) ??
            UNFAMILIAR_PRICING_METHOD_LABEL}
        </DetailRow>

        {knownLimitations.map((label) => (
          <DetailRow key={label.subject} subject={label.subject}>
            {label.detail}
          </DetailRow>
        ))}

        {namedPrices.length > 0 && (
          <DetailRow subject={priceDetailLabels.material}>
            <Box
              style={{
                display: "grid",
                gridTemplateColumns: "max-content max-content",
                columnGap: "var(--mantine-spacing-lg)",
                rowGap: 2,
              }}
            >
              {namedPrices.map((price, index) => (
                <Fragment key={index}>
                  <span>{price.material ?? EMPTY_CELL}</span>
                  <Text
                    span
                    inherit
                    ta="right"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatUnitPrice(price.unitPrice)}
                  </Text>
                </Fragment>
              ))}
            </Box>
          </DetailRow>
        )}

        <DetailRow subject={priceDetailLabels.source}>
          {distinctSources(details.prices).map((source, index) => (
            <SourceLink key={index} {...source} />
          ))}
        </DetailRow>
      </Box>

      {hasUnfamiliarLimitation && (
        <Group gap={6} wrap="nowrap" mt="xs">
          <IconAlertTriangle
            size={16}
            color="var(--mantine-color-yellow-6)"
            aria-hidden
          />
          <Text size="sm">{UNFAMILIAR_PRICING_LIMITATION_LABEL}</Text>
        </Group>
      )}
    </Box>
  );
}
