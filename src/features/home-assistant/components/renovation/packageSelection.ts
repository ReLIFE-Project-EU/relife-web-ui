import { PACKAGE_SELECTION_MAX } from "../../constants";
import type { RenovationPackage } from "../../context/types";
import {
  hasAssessableCosts,
  resolvePackageCosts,
  type CostInputs,
} from "../../services/packageCosts";

export function areSelectedPackagesReady(
  selectedPackages: RenovationPackage[],
  costInputs: CostInputs,
): boolean {
  return (
    selectedPackages.length > 0 &&
    selectedPackages.length <= PACKAGE_SELECTION_MAX &&
    selectedPackages.every((pkg) =>
      hasAssessableCosts(resolvePackageCosts(pkg, costInputs)),
    )
  );
}
