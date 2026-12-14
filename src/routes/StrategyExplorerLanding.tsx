import {
  IconListDetails,
  IconTarget,
  IconBuildingCommunity,
  IconChartBar,
} from "@tabler/icons-react";
import { ToolLanding } from "../components/shared/ToolLanding";
import { relifeConcepts } from "../constants/relifeConcepts";
import { RELIFE_TOOLS } from "../constants/tools";

const tool = RELIFE_TOOLS.find((entry) => entry.link === "/strategy-explorer")!;

const steps = [
  {
    icon: IconListDetails,
    title: "Building stock",
    description:
      "Select reference buildings by country and type, then enter how many properties each represents.",
  },
  {
    icon: IconTarget,
    title: "Renovation goal",
    description:
      "Focus on renovating within a budget, saving primary energy, or reducing CO₂ emissions.",
  },
  {
    icon: IconBuildingCommunity,
    title: "Renovation packages",
    description: "Compare predefined packages.",
  },
  {
    icon: IconChartBar,
    title: "Ranked results",
    description: `Compare ${relifeConcepts.investment.label.toLowerCase()}, ${relifeConcepts["rse-total-energy-savings"].label.toLowerCase()}, and ${relifeConcepts["rse-total-co2-reduction"].label.replace("Total", "total")}. See how many ${relifeConcepts["modeled-property"].unit} your budget covers.`,
  },
];

export function StrategyExplorerLanding() {
  return <ToolLanding tool={tool} action="Compare strategies" steps={steps} />;
}
