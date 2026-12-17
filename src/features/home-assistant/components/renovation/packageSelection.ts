import { PACKAGE_SELECTION_MAX } from "../../constants";
import type {
  RenovationMeasureId,
  RenovationPackage,
} from "../../context/types";
import {
  hasAssessableCosts,
  resolvePackageCosts,
  type CostField,
  type CostInputs,
} from "../../services/packageCosts";

export function areSelectedPackagesReady(
  selectedPackages: RenovationPackage[],
  costInputs: CostInputs,
  fields?: readonly CostField[],
): boolean {
  return (
    selectedPackages.length > 0 &&
    selectedPackages.length <= PACKAGE_SELECTION_MAX &&
    selectedPackages.every((pkg) =>
      hasAssessableCosts(resolvePackageCosts(pkg, costInputs), fields),
    )
  );
}

/** A package's measures, or undefined when its label already names them. */
export function packageMeasuresLine(
  pkg: RenovationPackage,
  measureName: (measureId: RenovationMeasureId) => string,
): string | undefined {
  const names = pkg.measureIds.map(measureName);
  return names.join(" + ") === pkg.label ? undefined : names.join(", ");
}
