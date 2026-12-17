/**
 * EnergyRenovationStep Component
 * Screen 2: Shows energy estimation results and allows renovation/funding selection.
 */

import { useContext, useEffect, useMemo } from "react";
import { Alert, Box, Divider, Flex, Stack, Text, Title } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { EnergyTariffPanel } from "../../../../components/shared/EnergyTariffPanel";
import { GlobalLoadingContext } from "../../../../contexts/global-loading";
import { logEnergyTariff } from "../../../../services/energyTariffService";
import { measuresAlreadyMet } from "../../../../services/renovationEcmParams";
import { auditLog } from "../../../../utils/auditLogger";
import { errorMessage } from "../../../../utils/errorMessage";
import { LineageLink } from "../../../lineage";
import { useHomeAssistant } from "../../hooks/useHomeAssistant";
import { useHomeAssistantServices } from "../../hooks/useHomeAssistantServices";
import { usePackageCostEstimation } from "../../hooks/usePackageCostEstimation";
import { EnergyMixDisplay, EPCDisplay } from "../energy";
import {
  AnalysisLevelSelector,
  FundingOptions,
  MeasureSelector,
  PackageCostEditor,
  PackageSelector,
  areSelectedPackagesReady,
} from "../renovation";
import { ErrorAlert, StepNavigation } from "../shared";
import {
  ANALYSIS_COST_FIELDS,
  toPackageFinancialInputs,
} from "../../services/packageCosts";

export function EnergyRenovationStep() {
  const { state, dispatch, gasTariff, electricityTariff } = useHomeAssistant();
  const { financial, renovation } = useHomeAssistantServices();
  const { withLoading } = useContext(GlobalLoadingContext);

  // A measure the home already meets stays out of the packages.
  const simulatedBui = state.estimation?.simulated.bui;
  const selectedMeasures = useMemo(() => {
    const alreadyMetIds = simulatedBui ? measuresAlreadyMet(simulatedBui) : [];
    return state.renovation.selectedMeasures.filter(
      (measureId) => !alreadyMetIds.includes(measureId),
    );
  }, [simulatedBui, state.renovation.selectedMeasures]);
  const suggestedPackages = state.suggestedPackages;
  const selectedPackageIds = state.selectedPackageIds;
  const selectedPackages = suggestedPackages.filter((pkg) =>
    selectedPackageIds.includes(pkg.id),
  );
  const floorArea = state.building.floorArea || 100;

  // Identify unsupported measures that are selected (if any)
  const unsupportedSelected = selectedMeasures.filter(
    (measureId) => !renovation.isAnalysisEligibleMeasure(measureId),
  );

  const isUnusableEstimation =
    state.estimation?.diagnostic?.level === "unusable";
  const isAssessment = state.analysisLevel === "assessment";
  const costFields = ANALYSIS_COST_FIELDS[state.analysisLevel];
  const canEvaluate =
    !isUnusableEstimation &&
    areSelectedPackagesReady(selectedPackages, state, costFields);

  const costEstimation = usePackageCostEstimation();
  const isEstimatingCosts = costEstimation.estimatingIds.size > 0;

  useEffect(() => {
    const nextPackages = renovation.suggestPackages(selectedMeasures);
    const hasSamePackages =
      nextPackages.length === suggestedPackages.length &&
      nextPackages.every(
        (pkg, index) =>
          suggestedPackages[index]?.id === pkg.id &&
          suggestedPackages[index]?.measureIds.join(",") ===
            pkg.measureIds.join(","),
      );

    if (hasSamePackages) {
      return;
    }

    dispatch({
      type: "SET_SUGGESTED_PACKAGES",
      packages: nextPackages,
    });
  }, [dispatch, renovation, selectedMeasures, suggestedPackages]);

  const handlePrevious = () => {
    dispatch({ type: "PREV_STEP" });
  };

  const handleEvaluate = async () => {
    if (
      !state.estimation ||
      isUnusableEstimation ||
      gasTariff.isLoading ||
      electricityTariff.isLoading ||
      gasTariff.eurPerKwh === null ||
      electricityTariff.eurPerKwh === null
    )
      return;

    dispatch({ type: "START_EVALUATION" });
    const auditCtx = auditLog.current() ?? undefined;
    logEnergyTariff("gas", gasTariff.eurPerKwh, gasTariff.reference, auditCtx);
    logEnergyTariff(
      "electricity",
      electricityTariff.eurPerKwh,
      electricityTariff.reference,
      auditCtx,
    );

    try {
      const scenarios = await withLoading(
        renovation.evaluateScenarios(
          state.building,
          state.estimation,
          selectedPackages,
          auditCtx,
        ),
        "HomeAssistant.evaluate.energy",
      );

      const financialRequest = {
        scenarios,
        packageFinancialInputs: toPackageFinancialInputs(
          selectedPackages,
          state,
        ),
        building: state.building,
        financialAssumptions: {
          gasTariffEurPerKwh: gasTariff.eurPerKwh,
          electricityTariffEurPerKwh: electricityTariff.eurPerKwh,
        },
        auditCtx,
      };
      const loadingKey = "HomeAssistant.evaluate.financial";

      if (isAssessment) {
        dispatch({
          type: "SET_EVALUATION_RESULTS",
          scenarios,
          financial: await withLoading(
            financial.calculateForAllScenarios({
              ...financialRequest,
              fundingOptions: state.funding,
              floorArea,
            }),
            loadingKey,
          ),
          breakEven: {},
        });
      } else {
        dispatch({
          type: "SET_EVALUATION_RESULTS",
          scenarios,
          financial: {},
          breakEven: await withLoading(
            financial.estimateBreakEvenForAllScenarios(financialRequest),
            loadingKey,
          ),
        });
      }

      dispatch({ type: "NEXT_STEP" });
    } catch (error) {
      dispatch({
        type: "EVALUATION_ERROR",
        error:
          error instanceof Error
            ? errorMessage(error)
            : "Failed to evaluate measures",
      });
    }
  };

  // Redirect to step 1 if no estimation data
  if (!state.estimation) {
    return (
      <Box>
        <Alert color="yellow">Complete step 1 first.</Alert>
        <StepNavigation
          currentStep={1}
          totalSteps={3}
          onPrevious={handlePrevious}
          previousLabel="Back to building details"
        />
      </Box>
    );
  }

  return (
    <Stack gap="xl">
      {/* Header */}
      <Flex
        direction={{ base: "column", md: "row" }}
        align="flex-start"
        gap="md"
      >
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Title order={2}>Energy results & renovation options</Title>
        </Box>
        <LineageLink scope="hra" />
      </Flex>

      {/* Energy Estimation Results */}
      <EPCDisplay />

      {/* Energy Mix */}
      <EnergyMixDisplay />

      <Divider my="md" />

      {/* Renovation Measures Selection */}
      <MeasureSelector />

      {/* Warning for unsupported measures */}
      {unsupportedSelected.length > 0 && (
        <Alert color="yellow" icon={<IconInfoCircle size={16} />}>
          Excluded from analysis:{" "}
          <Text span fw={700}>
            {unsupportedSelected
              .map((m) => renovation.getMeasure(m)?.name)
              .join(", ")}
          </Text>
          .
        </Alert>
      )}

      {suggestedPackages.length > 0 ? (
        <>
          <PackageSelector />
          <AnalysisLevelSelector />
          <PackageCostEditor
            selectedPackages={selectedPackages}
            fields={costFields}
            {...costEstimation}
          />
        </>
      ) : selectedMeasures.length > 0 ? (
        <Alert color="yellow" icon={<IconInfoCircle size={16} />}>
          Select at least one supported measure to continue.
        </Alert>
      ) : null}

      <Divider my="md" />

      {/* The break-even estimate assumes own funds and has no investment to subsidise. */}
      {isAssessment && <FundingOptions />}

      <EnergyTariffPanel
        gasTariff={gasTariff}
        electricityTariff={electricityTariff}
        onApplyTariffs={(tariffs) =>
          dispatch({ type: "SET_ENERGY_TARIFFS", ...tariffs })
        }
      />

      {/* Error display */}
      <ErrorAlert
        title="We couldn't compare your renovation options"
        details={state.error}
      />

      {/* Navigation */}
      <StepNavigation
        currentStep={1}
        totalSteps={3}
        onPrevious={handlePrevious}
        previousLabel="Back to building details"
        onPrimaryAction={handleEvaluate}
        primaryActionLabel="Compare renovation options"
        isLoading={state.isEvaluating}
        primaryDisabled={
          !canEvaluate ||
          gasTariff.isLoading ||
          electricityTariff.isLoading ||
          gasTariff.eurPerKwh === null ||
          electricityTariff.eurPerKwh === null
        }
        disabled={isEstimatingCosts}
        hint={
          selectedPackageIds.length === 0
            ? "Select at least one renovation package."
            : !canEvaluate
              ? "Each selected package needs its costs filled in."
              : null
        }
      />
    </Stack>
  );
}
