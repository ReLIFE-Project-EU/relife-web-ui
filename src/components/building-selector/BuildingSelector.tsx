import { Alert, Box, Card, Stack, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconAlertTriangle } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ArchetypeDetails } from "../../types/archetype";
import type { ArchetypeInfo } from "../../types/forecasting";
import { validateModifications } from "../../utils/archetypeModifier";
import { checkAreaArchetypeMismatch } from "../../utils/inputSanityChecks";
import { AdjustmentPanel } from "./AdjustmentPanel";
import {
  applyArchetypeChoice,
  deriveArchetypeChoices,
  EMPTY_ARCHETYPE_CHOICE,
  type ArchetypeChoice,
} from "./archetypeChoices";
import { ArchetypeSection } from "./ArchetypeSection";
import { LocationSection } from "./LocationSection";
import {
  COORDINATE_DECIMALS,
  SELECTOR_COPY,
  formatNumber,
} from "./selectorConfig";
import { useArchetypeCatalog } from "./useArchetypeCatalog";
import {
  buildDraftFromDetails,
  buildModifications,
  buildSelection,
  getArchetypeKey,
  getArchetypePeriod,
  getDisplayCountry,
  isFlatUnitSelection,
} from "./buildingSelectorUtils";
import type {
  BuildingSelectorAdjustmentScope,
  BuildingSelectorCoordinates,
  BuildingSelectorDraft,
  BuildingSelectorHandle,
  BuildingSelectorHost,
  BuildingSelectorInitialValue,
  BuildingSelectorSelection,
  BuildingSelectorService,
} from "./types";

function roundCoordinate(value: number): number {
  const factor = 10 ** COORDINATE_DECIMALS;
  return Math.round(value * factor) / factor;
}

/** Compares drafts, not derived modifications: the flat's area, the block floor
 *  count and the apartment level never become BuildingModifications. */
function draftsEqual(
  left: BuildingSelectorDraft | null,
  right: BuildingSelectorDraft | null,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;

  return (Object.keys(left) as (keyof BuildingSelectorDraft)[]).every(
    (key) => left[key] === right[key],
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function initialCoords(
  initialValue: BuildingSelectorInitialValue | undefined,
): BuildingSelectorCoordinates | null {
  const { lat, lng } = initialValue?.coords ?? {};
  return typeof lat === "number" && typeof lng === "number"
    ? { lat, lng }
    : null;
}

function buildInitialValueSignature(
  initialValue: BuildingSelectorInitialValue | undefined,
): string | null {
  if (!initialValue?.archetype) return null;

  return JSON.stringify({
    archetypeKey: getArchetypeKey(initialValue.archetype),
    coords: initialCoords(initialValue),
    floorArea: initialValue.floorArea ?? null,
    numberOfFloors: initialValue.numberOfFloors ?? null,
    apartmentLocation: initialValue.apartmentLocation ?? null,
    modifications: initialValue.modifications ?? null,
  });
}

interface BuildingSelectorProps {
  service: BuildingSelectorService;
  host: BuildingSelectorHost;
  adjustmentScope: BuildingSelectorAdjustmentScope;
  /** Model Apartment selections as a single flat inside the reference
   *  building: the floor-area input describes the user's apartment and the
   *  results are its share of the whole-building simulation. */
  flatUnitMode?: boolean;
  compact?: boolean;
  initialValue?: BuildingSelectorInitialValue;
  onSelectionChange: (selection: BuildingSelectorSelection | null) => void;
  ref?: React.Ref<BuildingSelectorHandle>;
}

export function BuildingSelector({
  service,
  host,
  adjustmentScope,
  flatUnitMode = false,
  compact = false,
  initialValue,
  onSelectionChange,
  ref,
}: BuildingSelectorProps) {
  const copy = SELECTOR_COPY[host];
  const {
    archetypes,
    detailsByKey,
    detailErrorsByKey,
    isCatalogLoading,
    catalogError,
    cacheDetails,
    ensureDetails,
    preloadDetails,
  } = useArchetypeCatalog(service);

  const [choice, setChoice] = useState<ArchetypeChoice>(EMPTY_ARCHETYPE_CHOICE);
  const [coords, setCoords] = useState(() => initialCoords(initialValue));
  const [selectingKey, setSelectingKey] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);
  const [selectedDetails, setSelectedDetails] =
    useState<ArchetypeDetails | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<BuildingSelectorDraft | null>(null);
  const [appliedDraft, setAppliedDraft] =
    useState<BuildingSelectorDraft | null>(null);
  const [
    adjustmentsOpen,
    {
      toggle: toggleAdjustments,
      open: openAdjustments,
      close: closeAdjustments,
    },
  ] = useDisclosure(false);
  const selectRequestIdRef = useRef(0);
  const lastInitialValueSignatureRef = useRef<string | null>(null);
  // The pin as of the latest event; an archetype that finishes loading after
  // the pin moved must be published at the new point.
  const coordsRef = useRef(coords);

  const options = useMemo(
    () => deriveArchetypeChoices(archetypes, choice),
    [archetypes, choice],
  );

  const initialValueSignature = useMemo(
    () => buildInitialValueSignature(initialValue),
    [initialValue],
  );

  const updateCoords = useCallback(
    (next: BuildingSelectorCoordinates | null) => {
      coordsRef.current = next;
      setCoords(next);
    },
    [],
  );

  /** Drops the archetype; the three answers and the pin stay. */
  const clearSelection = useCallback(
    (notify = true) => {
      selectRequestIdRef.current += 1;
      // The host's emptied value that follows is this change, not a reset.
      if (notify) lastInitialValueSignatureRef.current = null;
      setSelectingKey(null);
      setSelectedDetails(null);
      setSelectedKey(null);
      setDraft(null);
      setAppliedDraft(null);
      if (notify) onSelectionChange(null);
    },
    [onSelectionChange],
  );

  const resetAll = useCallback(
    (notify: boolean) => {
      clearSelection(notify);
      setChoice(EMPTY_ARCHETYPE_CHOICE);
      updateCoords(null);
      setSelectError(null);
      closeAdjustments();
    },
    [clearSelection, closeAdjustments, updateCoords],
  );

  useImperativeHandle(ref, () => ({ reset: () => resetAll(true) }));

  const hostRestores = initialValue !== undefined;

  const publishSelection = useCallback(
    (
      details: ArchetypeDetails,
      nextDraft: BuildingSelectorDraft,
      pin: BuildingSelectorCoordinates | null,
    ) => {
      const selection = buildSelection({
        details,
        draft: nextDraft,
        scope: adjustmentScope,
        // A building pinned in another country belongs to that country.
        country:
          (pin && service.detectCountryFromCoords(pin)) || details.country,
        coords: pin,
        flatUnit: flatUnitMode,
      });
      // The host hands this selection back as its value; that is not a
      // restore, and running one would drop unsaved adjustments.
      if (hostRestores) {
        lastInitialValueSignatureRef.current =
          buildInitialValueSignature(selection);
      }
      setAppliedDraft(nextDraft);
      onSelectionChange(selection);
    },
    [adjustmentScope, flatUnitMode, hostRestores, onSelectionChange, service],
  );

  useEffect(() => {
    if (!initialValueSignature || !initialValue?.archetype) {
      if (lastInitialValueSignatureRef.current === null) return;
      // The host dropped a restored building (start over): empty the selector.
      let stale = false;
      queueMicrotask(() => {
        if (stale) return;
        lastInitialValueSignatureRef.current = null;
        resetAll(false);
      });
      return () => {
        stale = true;
      };
    }

    if (lastInitialValueSignatureRef.current === initialValueSignature) return;
    lastInitialValueSignatureRef.current = initialValueSignature;
    let cancelled = false;
    let settled = false;

    service
      .getArchetypeDetails(initialValue.archetype)
      .then((details) => {
        settled = true;
        if (cancelled) return;
        const nextDraft = buildDraftFromDetails(
          details,
          initialValue.modifications,
          initialValue.apartmentLocation,
          { flatUnit: flatUnitMode },
        );
        if (typeof initialValue.floorArea === "number") {
          nextDraft.floorArea = initialValue.floorArea;
        }
        if (typeof initialValue.numberOfFloors === "number") {
          nextDraft.numberOfFloors = initialValue.numberOfFloors;
        }

        cacheDetails(details);
        setSelectedDetails(details);
        setSelectedKey(getArchetypeKey(details));
        setDraft(nextDraft);
        setAppliedDraft(nextDraft);
        setChoice({
          country: getDisplayCountry(details.country),
          category: details.category,
          period: getArchetypePeriod(details),
        });
        updateCoords(initialCoords(initialValue));
      })
      .catch(() => {
        settled = true;
        if (!cancelled) clearSelection(false);
      });

    return () => {
      cancelled = true;
      // An interrupted restore must run again on the next pass.
      if (!settled) lastInitialValueSignatureRef.current = null;
    };
  }, [
    cacheDetails,
    clearSelection,
    flatUnitMode,
    initialValue,
    initialValueSignature,
    resetAll,
    service,
    updateCoords,
  ]);

  useEffect(() => {
    return preloadDetails(options.matches);
  }, [options.matches, preloadDetails]);

  const selectArchetype = useCallback(
    async (archetype: ArchetypeInfo) => {
      const key = getArchetypeKey(archetype);
      const requestId = ++selectRequestIdRef.current;
      setSelectingKey(key);
      setSelectError(null);
      try {
        const details = await ensureDetails(archetype);
        if (requestId !== selectRequestIdRef.current) return;
        const nextDraft = buildDraftFromDetails(details, undefined, undefined, {
          flatUnit: flatUnitMode,
        });
        setSelectedDetails(details);
        setSelectedKey(key);
        setDraft(nextDraft);
        setSelectingKey(null);
        publishSelection(details, nextDraft, coordsRef.current);
        // Surface the flat defaults (apartment area + level) right away so the
        // user sees and can correct what will be modeled.
        if (isFlatUnitSelection(flatUnitMode, details)) openAdjustments();
        else closeAdjustments();
      } catch (error) {
        if (requestId !== selectRequestIdRef.current) return;
        clearSelection();
        setSelectError(
          getErrorMessage(error, "Failed to load reference building details."),
        );
      }
    },
    [
      clearSelection,
      closeAdjustments,
      ensureDetails,
      flatUnitMode,
      openAdjustments,
      publishSelection,
    ],
  );

  const handleChoiceChange = useCallback(
    (patch: Partial<ArchetypeChoice>) => {
      const nextChoice = applyArchetypeChoice(archetypes, choice, patch);
      const { matches } = deriveArchetypeChoices(archetypes, nextChoice);
      setChoice(nextChoice);
      setSelectError(null);
      // A building in another country is somewhere else: back to its catalogue location.
      if (nextChoice.country !== choice.country) updateCoords(null);

      if (matches.length !== 1) {
        if (selectedKey || selectingKey) clearSelection();
      } else if (getArchetypeKey(matches[0]) !== selectedKey) {
        void selectArchetype(matches[0]);
      } else if (selectingKey) {
        // Back on the selected archetype: drop the one still loading.
        selectRequestIdRef.current += 1;
        setSelectingKey(null);
      }
    },
    [
      archetypes,
      choice,
      clearSelection,
      selectArchetype,
      selectedKey,
      selectingKey,
      updateCoords,
    ],
  );

  const moveLocation = useCallback(
    (next: BuildingSelectorCoordinates | null) => {
      updateCoords(next);
      // Unsaved adjustments stay unsaved: publish what was last applied.
      if (selectedDetails && appliedDraft) {
        publishSelection(selectedDetails, appliedDraft, next);
      }
    },
    [appliedDraft, publishSelection, selectedDetails, updateCoords],
  );

  const handleLocationChange = useCallback(
    (lat: number, lng: number) =>
      moveLocation({ lat: roundCoordinate(lat), lng: roundCoordinate(lng) }),
    [moveLocation],
  );

  const resetLocation = useCallback(() => moveLocation(null), [moveLocation]);

  const applyAdjustments = useCallback(() => {
    if (!selectedDetails || !draft) return;
    const validation = validateModifications(
      buildModifications(selectedDetails, draft, adjustmentScope, {
        flatUnit: flatUnitMode,
      }) ?? {},
      selectedDetails,
    );
    if (!validation.isValid) return;

    publishSelection(selectedDetails, draft, coordsRef.current);
  }, [adjustmentScope, draft, flatUnitMode, publishSelection, selectedDetails]);

  const pin = coords ?? selectedDetails?.location ?? null;
  const pinCountry = useMemo(
    () => (pin ? getDisplayCountry(service.detectCountryFromCoords(pin)) : ""),
    [pin, service],
  );

  const flatUnit = selectedDetails
    ? isFlatUnitSelection(flatUnitMode, selectedDetails)
    : false;
  const activeModifications =
    selectedDetails && draft
      ? buildModifications(selectedDetails, draft, adjustmentScope, {
          flatUnit: flatUnitMode,
        })
      : undefined;
  const hasUnsavedChanges = !draftsEqual(draft, appliedDraft);
  const modificationValidation = selectedDetails
    ? validateModifications(activeModifications ?? {}, selectedDetails)
    : { isValid: true, errors: [] };
  // A flat cannot be larger than the reference building it sits in.
  const flatAreaErrors =
    flatUnit &&
    selectedDetails &&
    draft &&
    typeof draft.floorArea === "number" &&
    draft.floorArea > selectedDetails.floorArea
      ? [
          {
            field: "floorArea",
            message: `Apartment floor area cannot exceed the reference building (${formatNumber(selectedDetails.floorArea)} m²).`,
          },
        ]
      : [];
  const validationResult = {
    isValid: modificationValidation.isValid && flatAreaErrors.length === 0,
    errors: [...modificationValidation.errors, ...flatAreaErrors],
  };
  // In flat mode a small area vs. the whole building is expected, not a
  // mismatch worth warning about.
  const areaWarning =
    !flatUnit && selectedDetails && draft && typeof draft.floorArea === "number"
      ? checkAreaArchetypeMismatch(draft.floorArea, selectedDetails.floorArea)
      : { warning: false, message: "" };

  return (
    <Card withBorder radius="md" p={compact ? "md" : "lg"}>
      <Stack gap="md">
        <Box>
          {copy.title && (
            <Text fw={700} size={compact ? "md" : "lg"}>
              {copy.title}
            </Text>
          )}
          <Text c="dimmed" size="sm">
            {copy.description}
          </Text>
        </Box>

        {(catalogError ?? selectError) && (
          <Alert
            color="red"
            variant="light"
            icon={<IconAlertTriangle size={16} />}
          >
            {catalogError ?? selectError}
          </Alert>
        )}

        <ArchetypeSection
          copy={copy}
          compact={compact}
          isLoading={isCatalogLoading}
          choice={choice}
          options={options}
          detailsByKey={detailsByKey}
          detailErrorsByKey={detailErrorsByKey}
          selectedKey={selectedKey}
          selectingKey={selectingKey}
          onChoiceChange={handleChoiceChange}
          onSelect={(archetype) => void selectArchetype(archetype)}
        />

        {selectedDetails && pin && (
          <LocationSection
            copy={copy}
            compact={compact}
            pin={pin}
            userPlaced={coords !== null}
            pinCountry={pinCountry}
            onLocationChange={handleLocationChange}
            onReset={resetLocation}
          />
        )}

        {selectedDetails && draft && (
          <AdjustmentPanel
            copy={copy}
            scope={adjustmentScope}
            flatUnit={flatUnit}
            details={selectedDetails}
            draft={draft}
            activeModifications={activeModifications}
            hasUnsavedChanges={hasUnsavedChanges}
            validation={validationResult}
            areaWarning={areaWarning}
            opened={adjustmentsOpen}
            onToggle={toggleAdjustments}
            onDraftChange={(patch) =>
              setDraft((current) =>
                current ? { ...current, ...patch } : current,
              )
            }
            onApply={applyAdjustments}
          />
        )}
      </Stack>
    </Card>
  );
}
