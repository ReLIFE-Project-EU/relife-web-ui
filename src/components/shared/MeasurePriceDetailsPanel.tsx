import { Anchor, Group, Stack, Table, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import type { ReactNode } from "react";
import {
  UNFAMILIAR_PRICING_LIMITATION_LABEL,
  UNFAMILIAR_PRICING_METHOD_LABEL,
  labelForCode,
  priceDetailLabels,
  pricingLimitationLabels,
  pricingMethodLabels,
} from "../../constants/relifeConcepts";
import type { MeasurePrice, MeasurePriceDetails } from "../../types/renovation";
import { ConceptLabel } from "./ConceptLabel";

const EMPTY_CELL = "—";
const SEPARATOR = " · ";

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

interface DetailLineProps {
  subject: string;
  children: ReactNode;
}

function DetailLine({ subject, children }: DetailLineProps) {
  return (
    <Text size="sm">
      <Text span inherit fw={500}>
        {subject}
      </Text>
      {SEPARATOR}
      {children}
    </Text>
  );
}

function SourceLine({ source, sourceUrl }: PriceSource) {
  const text = source ?? priceDetailLabels.unknownSource;
  return (
    <DetailLine subject={priceDetailLabels.source}>
      {sourceUrl ? (
        <Anchor
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          inherit
        >
          {text}
        </Anchor>
      ) : (
        text
      )}
    </DetailLine>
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

  return (
    <Stack gap="xs">
      <DetailLine subject={priceDetailLabels.method}>
        {labelForCode(pricingMethodLabels, details.method) ??
          UNFAMILIAR_PRICING_METHOD_LABEL}
      </DetailLine>

      {knownLimitations.map((label) => (
        <DetailLine key={label.subject} subject={label.subject}>
          {label.detail}
        </DetailLine>
      ))}

      {hasUnfamiliarLimitation && (
        <Group gap={6} wrap="nowrap">
          <IconAlertTriangle
            size={16}
            color="var(--mantine-color-yellow-6)"
            aria-hidden
          />
          <Text size="sm">{UNFAMILIAR_PRICING_LIMITATION_LABEL}</Text>
        </Group>
      )}

      <Table verticalSpacing={4} withRowBorders={false}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{priceDetailLabels.material}</Table.Th>
            <Table.Th ta="right">
              <ConceptLabel conceptId="unit-price" withExplainer={false} />
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {details.prices.map((price, index) => (
            <Table.Tr key={index}>
              <Table.Td>{price.material ?? EMPTY_CELL}</Table.Td>
              <Table.Td ta="right">{formatUnitPrice(price.unitPrice)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {distinctSources(details.prices).map((source, index) => (
        <SourceLine key={index} {...source} />
      ))}
    </Stack>
  );
}
