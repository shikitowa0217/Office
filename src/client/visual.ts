import { effectiveState } from "../shared/feed";
import type { BotSnapshot, TeamMember } from "../shared/types";
import { inwardFacing, lookAt, type OfficePlan, type Point } from "./layout";

export type GoalPose = "lounge" | "work" | "stand" | "error";

export interface VisualBot {
  id: string;
  name: string;
  department: string;
  color: string;
  accessory: string;
  pose: GoalPose;
  x: number;
  z: number;
  facing: number;
  carry: boolean;
  detail: string;
}

function place(
  point: Point,
  pose: GoalPose,
  facing: number,
  carry: boolean,
  detail: string,
  member: Pick<TeamMember, "id" | "name" | "department" | "color" | "accessory">,
): VisualBot {
  return {
    id: member.id,
    name: member.name,
    department: member.department,
    color: member.color,
    accessory: member.accessory,
    pose,
    x: point.x,
    z: point.z,
    facing,
    carry,
    detail,
  };
}

export function present(input: {
  team: TeamMember[];
  bots: Record<string, BotSnapshot>;
  now: number;
  plan: OfficePlan;
}): VisualBot[] {
  return input.team.map((member, index) => {
    const snap = input.bots[member.id];
    const zone = input.plan.zoneById.get(member.id);
    const seat = input.plan.seats[index % input.plan.seats.length] ?? input.plan.seats[0]!;
    const lounge = () =>
      place(seat, "lounge", inwardFacing(seat), false, "", member);

    if (!snap || !zone) return lounge();
    const eff = effectiveState(snap.state, snap.updatedAt, input.now);
    if (eff === "idle") return lounge();

    const detail = [eff, snap.text, snap.task].filter((part) => part && part.length > 0).join(" · ");
    if ((eff === "working" || eff === "waiting") && snap.handoffTo) {
      const target = input.plan.zoneById.get(snap.handoffTo);
      if (target) {
        return place(
          target.visitor,
          "stand",
          lookAt(target.visitor, target.desk),
          true,
          detail,
          member,
        );
      }
    }
    if (eff === "done") {
      return place(seat, "lounge", inwardFacing(seat), false, detail, member);
    }
    const pose: GoalPose = eff === "working" ? "work" : eff === "error" ? "error" : "stand";
    return place(zone.stand, pose, zone.facing, false, detail, member);
  });
}
