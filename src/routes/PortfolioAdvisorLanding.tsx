import {
  IconListDetails,
  IconTool,
  IconChartBar,
  IconCalculator,
} from "@tabler/icons-react";
import { ToolLanding } from "../components/shared/ToolLanding";
import { relifeConcepts } from "../constants/relifeConcepts";
import { RELIFE_TOOLS } from "../constants/tools";

const tool = RELIFE_TOOLS.find((entry) => entry.link === "/portfolio-advisor")!;

const steps = [
  {
    icon: IconListDetails,
    title: "Building portfolio",
    description:
      "Add buildings manually or import a CSV from your saved portfolios.",
  },
  {
    icon: IconTool,
    title: "Renovation measures",
    description:
      "Set measures for the whole portfolio or choose them for individual buildings.",
  },
  {
    icon: IconChartBar,
    title: "Financial results and risk",
    description: `Compare ${relifeConcepts.npv.label.toLowerCase()}, ${relifeConcepts.roi.label.toLowerCase()}, and ${relifeConcepts["payback-period"].label.toLowerCase()}. Inspect risk estimates for individual buildings.`,
  },
  {
    icon: IconCalculator,
    title: "Portfolio and building results",
    description:
      "Review portfolio totals and compare individual building results.",
  },
];

export function PortfolioAdvisorLanding() {
  return (
    <ToolLanding tool={tool} action="Start portfolio analysis" steps={steps} />
  );
}
