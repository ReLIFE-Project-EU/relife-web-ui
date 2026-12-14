import {
  IconHome2,
  IconListCheck,
  IconCoin,
  IconBulb,
} from "@tabler/icons-react";
import { ToolLanding } from "../components/shared/ToolLanding";
import { relifeConcepts } from "../constants/relifeConcepts";
import { RELIFE_TOOLS } from "../constants/tools";

const tool = RELIFE_TOOLS.find((entry) => entry.link === "/home-assistant")!;

const steps = [
  {
    icon: IconHome2,
    title: "Your home",
    description: "Add your home's location, type, and construction period.",
  },
  {
    icon: IconListCheck,
    title: "Renovation options",
    description: "Choose insulation, windows, heating, or solar panels.",
  },
  {
    icon: IconCoin,
    title: "Funding and returns",
    description: `Include a loan or subsidy and compare ${relifeConcepts.roi.label.toLowerCase()} and ${relifeConcepts["payback-period"].label.toLowerCase()}.`,
  },
  {
    icon: IconBulb,
    title: "Your priorities",
    description: `Rank packages by your ${relifeConcepts["priority-profile"].label.toLowerCase()}, with a focus on cost, health, or the environment.`,
  },
];

export function HomeAssistantLanding() {
  return <ToolLanding tool={tool} action="Start planning" steps={steps} />;
}
