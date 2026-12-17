---
name: relife-design
description: ReLIFE's flat, text-first visual language. Use when building or restyling ReLIFE UI, or making a ReLIFE mockup, slide, or prototype.
---

# ReLIFE Design

The look is **flat** and **text-first**: structure and plain words carry the meaning, and chrome appears only where it adds some.

Done when every rule below holds on a rendered screenshot of each screen you changed, at desktop and phone width.

Where a neighbouring component differs from a rule, match the rule in the code you touch and report the neighbour.

## Rules

- **Text before chrome.** Write status and qualifiers as words ("Optional", "3 of 3 selected", "#1"). A badge is for a category the user must tell apart at a glance; make it small, light, and sentence case.
- **Flat surfaces.** White cards with a light border. Separate groups with a rule (top border, left border, section divider). Icons sit bare: `ThemeIcon variant="transparent"`. Motion only marks a state change.
- **Selection is a border.** A selected card has a 2px `relife.7` border on white plus a check icon or checkbox, with padding reduced by 1px so it keeps its size.
- **Color has one job per screen.** Pick the single distinction color encodes there (the cost editor: who supplied a number) and keep everything else neutral. Persona accents mark whose tool it is: blue for policy and research, teal for finance and ESCOs, orange for homeowners.
- **Sentence case.** Small labels are `xs`, weight 500, dimmed; use `MetricEyebrow`.
- **Figures carry the weight.** Key numbers are weight 700 with tabular numerals, beside quiet labels.
- **Contrast.** Small text and icons use `gray.7` or darker, or a `.8` shade.
- **One term, one source.** Concept names, units, and explanations come from `relifeConcepts` through `ConceptLabel` or `ConceptExplainer`. State a unit once per field.
- **Structure explains.** When a control seems to need a sentence of explanation, change the layout until it reads on its own.

## Patterns

| Need                                | Pattern                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Section of a wizard step            | `Title order={4}`, bare or in a bordered `Card` with `p="lg"`                                           |
| Repeated fields in rows             | Shared column headers from `sm` up; each input's own label returns when rows stack                      |
| Derived value the user may override | Text until an explicit edit action turns it into an input with a visible reset                          |
| Secondary detail                    | Collapsed behind a worded toggle ("Show price details")                                                 |
| Loading                             | Placeholder in the affected cell and a small spinner in the section header; errors wait for user action |
| Selection limit                     | A counter and disabled controls                                                                         |

Reference implementations: `PackageCostEditor.tsx` and `PackageSelector.tsx` in `src/features/home-assistant/components/renovation/`, and `MetricCard.tsx`, `RenovationMeasureCard.tsx`, and `FundingSummary.tsx` in `src/components/shared/`.

## Outside the app

A mockup, slide, or prototype follows the same rules with the palette from `src/theme.ts`, the system font stack, and the logos in `assets/` used unmodified. Production code uses the logos already in `public/`.
