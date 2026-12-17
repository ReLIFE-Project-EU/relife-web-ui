/**
 * Looks up each selected package's reference costs once and stores them as its
 * estimate. Amounts the user typed are kept apart, so a lookup never replaces
 * them. Keeps the fetching/effects out of the presentational components.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { lookupPackageCosts } from "../../../services/packageCostLookup";
import type { MeasureCost } from "../../../types/renovation";
import { useHomeAssistant } from "./useHomeAssistant";
import { useHomeAssistantServices } from "./useHomeAssistantServices";

export interface PackageCostEstimation {
  /** Package ids whose cost estimate is currently in flight. */
  estimatingIds: ReadonlySet<string>;
  /** Per-package estimation error messages, keyed by package id. */
  errorsById: Readonly<Record<string, string>>;
  /** Clear the error for a package and re-run its estimate. */
  retry: (packageId: string) => void;
}

/** Whole euros, so the rows shown add up to the package total. */
function roundedAmounts(row: MeasureCost): MeasureCost {
  return {
    ...row,
    cost: row.cost === null ? null : Math.round(row.cost),
    ...(row.annualMaintenanceCost !== undefined && {
      annualMaintenanceCost: Math.round(row.annualMaintenanceCost),
    }),
  };
}

export function usePackageCostEstimation(): PackageCostEstimation {
  const { state, dispatch } = useHomeAssistant();
  const { financial } = useHomeAssistantServices();

  const [estimatingIds, setEstimatingIds] = useState<Set<string>>(new Set());
  const [errorsById, setErrorsById] = useState<Record<string, string>>({});

  // Persists across renders to guard against duplicate concurrent estimates.
  const inFlightRef = useRef<Set<string>>(new Set());
  // Packages whose one-shot auto-estimate has already been triggered; reset when
  // a package is deselected so re-selecting estimates again.
  const attemptedRef = useRef<Set<string>>(new Set());

  // False once the step is left, so a late result is not stored for a home
  // that may have changed since.
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const { selectedPackageIds, suggestedPackages, packageCostEstimates } = state;

  // Narrow inputs the estimate actually consumes, so unrelated building edits
  // don't recreate the callback (and re-run the effect).
  const buildingCountry = state.building.country;
  const simulated = state.estimation?.simulated ?? null;

  const clearError = useCallback((packageId: string) => {
    setErrorsById((prev) => {
      if (!(packageId in prev)) return prev;
      const next = { ...prev };
      delete next[packageId];
      return next;
    });
  }, []);

  const estimate = useCallback(
    async (packageId: string) => {
      if (inFlightRef.current.has(packageId)) return;

      const pkg = suggestedPackages.find((p) => p.id === packageId);
      if (!pkg) return;

      inFlightRef.current.add(packageId);
      setEstimatingIds((prev) => new Set(prev).add(packageId));
      clearError(packageId);

      try {
        const result = await lookupPackageCosts(
          {
            country: buildingCountry,
            simulated,
            measureIds: pkg.measureIds,
          },
          { financial },
        );

        if (!mountedRef.current) return;
        dispatch({
          type: "SET_PACKAGE_COST_ESTIMATE",
          packageId,
          measureCosts: result.measureCosts.map(roundedAmounts),
          unpricedMeasureIds: result.unpricedMeasureIds,
        });
      } catch (error) {
        setErrorsById((prev) => ({
          ...prev,
          [packageId]:
            error instanceof Error
              ? error.message
              : "Failed to estimate costs.",
        }));
      } finally {
        inFlightRef.current.delete(packageId);
        setEstimatingIds((prev) => {
          const next = new Set(prev);
          next.delete(packageId);
          return next;
        });
      }
    },
    [
      financial,
      dispatch,
      clearError,
      suggestedPackages,
      buildingCountry,
      simulated,
    ],
  );

  useEffect(() => {
    // Forget bookkeeping for packages that are no longer selected.
    for (const id of attemptedRef.current) {
      if (!selectedPackageIds.includes(id)) {
        attemptedRef.current.delete(id);
        clearError(id);
      }
    }

    for (const packageId of selectedPackageIds) {
      if (
        !packageCostEstimates[packageId] &&
        !attemptedRef.current.has(packageId) &&
        !errorsById[packageId] &&
        !inFlightRef.current.has(packageId)
      ) {
        attemptedRef.current.add(packageId);
        void estimate(packageId);
      }
    }
  }, [
    selectedPackageIds,
    packageCostEstimates,
    errorsById,
    estimate,
    clearError,
  ]);

  // `estimate` clears any prior error for the package as it starts.
  const retry = useCallback(
    (packageId: string) => void estimate(packageId),
    [estimate],
  );

  return { estimatingIds, errorsById, retry };
}
