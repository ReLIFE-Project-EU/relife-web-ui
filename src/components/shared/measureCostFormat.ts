import type { CapexPriceUnit } from "../../types/financial";
import type { MeasureCost, RenovationMeasureId } from "../../types/renovation";
import { formatCurrency } from "../../utils/formatters";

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

export function formatUnitPrice(
  unitPrice: number,
  unit: CapexPriceUnit,
  measureId: RenovationMeasureId,
): string {
  if (unit === "EUR") return formatCurrency(unitPrice);
  return `${unitPriceFormatter.format(unitPrice)} €/${quantityUnit(unit, measureId)}`;
}

/** Undefined for a price that does not scale with a quantity. */
export function formatQuantity(row: MeasureCost): string | undefined {
  if (row.quantity === null || row.unit === null) return undefined;
  return `${quantityFormatter.format(row.quantity)} ${quantityUnit(row.unit, row.measureId)}`;
}
