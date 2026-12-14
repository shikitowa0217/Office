import type { TeamMember } from "../shared/types";
import { inwardFacing, lookAt, type OfficePlan } from "./layout";
import type { GoalPose, VisualBot } from "./visual";

const LOOP = 36;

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

export function createSimulation(plan: OfficePlan, team: TeamMember[]): Simulation {
  let on = false;
  let started = 0;

  function sample(now: number): VisualBot[] {
    if (!on || team.length === 0) return [];
    const t = ((now - started) / 1000) % LOOP;
    const phase = t < 6 ? "stations" : t < 15 ? "handoff1" : t < 24 ? "handoff2" : t < 30 ? "mixed" : "ease";
    const lead = team[0]!;
    const leadZone = plan.zoneById.get(lead.id);
    const visuals: VisualBot[] = [];
    if (leadZone) {
      const seat = plan.seats[0]!;
      const atLounge = phase === "ease";
      const waiting = phase === "handoff1";
      const pose: GoalPose = atLounge ? "lounge" : waiting ? "stand" : "work";
      visuals.push({
        id: lead.id,
        name: lead.name,
        department: lead.department,
        color: lead.color,
        accessory: lead.accessory,
        pose,
        x: atLounge ? seat.x : leadZone.stand.x,
        z: atLounge ? seat.z : leadZone.stand.z,
        facing: atLounge ? inwardFacing(seat) : leadZone.facing,
        carry: false,
        detail: atLounge ? "" : waiting ? "waiting · At her office" : "working · Reviewing the queue",
      });
      plan.spares.slice(0, 3).forEach((spare, index) => {
        const look = DEMO_LOOKS[index] ?? DEMO_LOOKS[0]!;
        const loungeSeat = plan.seats[(index + 1) % plan.seats.length]!;
        let pose: GoalPose = "work";
        let point = spare.stand;
        let facing = spare.facing;
        let carry = false;
        let detail = "working · Desk work";
        if (phase === "ease") {
          pose = "lounge";
          point = loungeSeat;
          facing = inwardFacing(loungeSeat);
          detail = "";
        } else if ((phase === "handoff1" && index === 0) || (phase === "handoff2" && index === 1)) {
          pose = "stand";
          point = leadZone.visitor;
          facing = lookAt(point, leadZone.desk);
          carry = true;
          detail = "working · Handing off notes";
        } else if (phase === "mixed" && index === 2) {
          pose = "error";
          detail = "error · Needs a rerun";
        }
        visuals.push({
          id: `demo-${index + 1}`,
          name: "Demo",
          department: "",
          color: look.color,
          accessory: look.accessory,
          pose,
          x: point.x,
          z: point.z,
          facing,
          carry,
          detail,
        });
      });
    }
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
