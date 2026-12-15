import type { TeamMember } from "../shared/types";
import type { OfficePlan } from "./layout";
import { atDesk, atSeat, visiting, type VisualBot } from "./visual";

const LOOP = 48;

const DEMO_LOOKS = [
  { color: "#3e4c4a", accessory: "headset" },
  { color: "#4c3e48", accessory: "folder" },
  { color: "#4a453c", accessory: "mug" },
];

export interface Simulation {
  toggle(): boolean;
  isOn(): boolean;
  sample(now: number): VisualBot[];
}

/**
 * A busy day in the browser only: TOWA goes upstairs to her bedroom desk,
 * two demo bots bring her notes, one hits an error, then everyone rests downstairs.
 */
export function createSimulation(plan: OfficePlan, team: TeamMember[]): Simulation {
  let on = false;
  let started = 0;

  function sample(now: number): VisualBot[] {
    if (!on || team.length === 0) return [];
    const t = ((now - started) / 1000) % LOOP;
    const phase = t < 14 ? "stations" : t < 22 ? "handoff1" : t < 30 ? "handoff2" : t < 38 ? "mixed" : "ease";
    const lead = team[0]!;
    const leadZone = plan.zoneById.get(lead.id);
    if (!leadZone) return [];
    const visuals: VisualBot[] = [];
    if (phase === "ease") visuals.push(atSeat(plan.seats[0]!, "", lead));
    else if (phase === "handoff1") visuals.push(atDesk(leadZone, "sit", "waiting · Reading the notes", lead));
    else visuals.push(atDesk(leadZone, "work", "working · Reviewing the queue", lead));

    plan.spares.slice(0, 3).forEach((spare, index) => {
      const look = DEMO_LOOKS[index] ?? DEMO_LOOKS[0]!;
      const demo = {
        id: `demo-${index + 1}`,
        name: "Demo",
        department: "",
        color: look.color,
        accessory: look.accessory,
      };
      if (phase === "ease") {
        visuals.push(atSeat(plan.seats[(index + 1) % plan.seats.length]!, "", demo));
      } else if ((phase === "handoff1" && index === 0) || (phase === "handoff2" && index === 1)) {
        visuals.push(visiting(leadZone, "working · Handing off notes", demo));
      } else if (phase === "mixed" && index === 2) {
        visuals.push(atDesk(spare, "error", "error · Needs a rerun", demo));
      } else {
        visuals.push(atDesk(spare, "work", "working · Desk work", demo));
      }
    });
    return visuals;
  }

  return {
    toggle() {
      on = !on;
      if (on) started = performance.now();
      return on;
    },
    isOn: () => on,
    sample,
  };
}
