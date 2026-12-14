import { Table } from "@mantine/core";
import type { CapexPriceUnit } from "../../types/financial";
import type { MeasureCost, RenovationMeasureId } from "../../types/renovation";
import { formatCurrency } from "../../utils/formatters";
import { ConceptLabel } from "./ConceptLabel";

const EMPTY_CELL = "—";

const quantityFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});
const unitPriceFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

/** Unit a quantity is shown in; a PV array is sized in kWp. */
function quantityUnit(
  unit: CapexPriceUnit,
  measureId: RenovationMeasureId,
): string {
  if (unit === "EUR/m2") return "m²";
  return measureId === "pv" ? "kWp" : "kW";
}

function formatUnitPrice(row: MeasureCost): string {
  if (row.unitPrice === null || row.unit === null) return EMPTY_CELL;
  if (row.unit === "EUR") return formatCurrency(row.unitPrice);
  return `${unitPriceFormatter.format(row.unitPrice)} €/${quantityUnit(row.unit, row.measureId)}`;
}

function formatQuantity(row: MeasureCost): string {
  if (row.quantity === null || row.unit === null) return EMPTY_CELL;
  return `${quantityFormatter.format(row.quantity)} ${quantityUnit(row.unit, row.measureId)}`;
}

interface MeasureCostTableProps {
  rows: MeasureCost[];
  measureName: (measureId: RenovationMeasureId) => string;
}

/** Quantity, unit price and cost behind each measure of an estimated package. */
export function MeasureCostTable({ rows, measureName }: MeasureCostTableProps) {
  return (
    <Table.ScrollContainer minWidth={420}>
      <Table verticalSpacing={4}>
        <Table.Thead>
          <Table.Tr>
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
          {rows.map((row) => (
            <Table.Tr key={row.measureId}>
              <Table.Td>{measureName(row.measureId)}</Table.Td>
              <Table.Td ta="right">{formatQuantity(row)}</Table.Td>
              <Table.Td ta="right">{formatUnitPrice(row)}</Table.Td>
              <Table.Td ta="right">
                {row.cost === null ? EMPTY_CELL : formatCurrency(row.cost)}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
