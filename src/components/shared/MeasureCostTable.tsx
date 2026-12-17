import { ActionIcon, Table } from "@mantine/core";
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react";
import { Fragment, useState } from "react";
import { priceDetailLabels } from "../../constants/relifeConcepts";
import type { MeasureCost, RenovationMeasureId } from "../../types/renovation";
import { formatCurrency } from "../../utils/formatters";
import { ConceptLabel } from "./ConceptLabel";
import { formatQuantity, formatUnitPrice } from "./measureCostFormat";
import { MeasurePriceDetailsPanel } from "./MeasurePriceDetailsPanel";

const EMPTY_CELL = "—";
const COLUMN_COUNT = 5;
const TOGGLE_COLUMN_WIDTH = 36;

interface MeasureCostTableProps {
  rows: MeasureCost[];
  measureName: (measureId: RenovationMeasureId) => string;
}

/** Quantity, unit price and cost behind each measure of an estimated package. */
export function MeasureCostTable({ rows, measureName }: MeasureCostTableProps) {
  const [openIds, setOpenIds] = useState<ReadonlySet<RenovationMeasureId>>(
    new Set(),
  );

  const toggle = (measureId: RenovationMeasureId) =>
    setOpenIds((current) => {
      const next = new Set(current);
      if (!next.delete(measureId)) next.add(measureId);
      return next;
    });

  return (
    <Table.ScrollContainer minWidth={420}>
      <Table verticalSpacing={4}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={TOGGLE_COLUMN_WIDTH} />
            <Table.Th>Measure</Table.Th>
            <Table.Th ta="right">
              <ConceptLabel conceptId="measure-quantity" />
            </Table.Th>
            <Table.Th ta="right">
              <ConceptLabel conceptId="unit-price" />
            </Table.Th>
            <Table.Th ta="right">
              <ConceptLabel conceptId="investment" withUnit={false} />
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => {
            const { measureId, unit } = row;
            // Prices are formatted in the row's unit, so details need one.
            const priceDetails = unit === null ? undefined : row.priceDetails;
            const isOpen = openIds.has(measureId);
            const toggleLabel = isOpen
              ? priceDetailLabels.hide
              : priceDetailLabels.show;
            const ToggleIcon = isOpen ? IconChevronDown : IconChevronRight;

            return (
              <Fragment key={measureId}>
                <Table.Tr>
                  <Table.Td>
                    {priceDetails && (
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        size="sm"
                        aria-label={toggleLabel}
                        aria-expanded={isOpen}
                        onClick={() => toggle(measureId)}
                      >
                        <ToggleIcon size={16} />
                      </ActionIcon>
                    )}
                  </Table.Td>
                  <Table.Td>{measureName(measureId)}</Table.Td>
                  <Table.Td ta="right">
                    {formatQuantity(row) ?? EMPTY_CELL}
                  </Table.Td>
                  <Table.Td ta="right">
                    {row.unitPrice === null || unit === null
                      ? EMPTY_CELL
                      : formatUnitPrice(row.unitPrice, unit, measureId)}
                  </Table.Td>
                  <Table.Td ta="right">
                    {row.cost === null ? EMPTY_CELL : formatCurrency(row.cost)}
                  </Table.Td>
                </Table.Tr>
                {priceDetails && unit !== null && isOpen && (
                  <Table.Tr>
                    <Table.Td />
                    <Table.Td colSpan={COLUMN_COUNT - 1}>
                      <MeasurePriceDetailsPanel
                        details={priceDetails}
                        formatUnitPrice={(unitPrice) =>
                          formatUnitPrice(unitPrice, unit, measureId)
                        }
                      />
                    </Table.Td>
                  </Table.Tr>
                )}
              </Fragment>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
