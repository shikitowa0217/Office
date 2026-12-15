import { effectiveState } from "../shared/feed";
import type { BotSnapshot, TeamMember } from "../shared/types";
import { lookAt, type Level, type OfficePlan, type Point, type Seat, type Zone } from "./layout";

/**
 * lounge: sitting on the sofa or a lounge chair.
 * work: seated at a desk, typing on the laptop (with the odd stretch).
 * sit: seated at a desk, hands still (waiting).
 * stand / error: on their feet.
 */
export type GoalPose = "lounge" | "work" | "sit" | "stand" | "error";

export interface VisualBot {
  id: string;
  name: string;
  department: string;
  color: string;
  accessory: string;
  pose: GoalPose;
  level: Level;
  x: number;
  z: number;
  /** Nav node next to this spot. */
  node: string;
  facing: number;
  carry: boolean;
  detail: string;
}

type Member = Pick<TeamMember, "id" | "name" | "department" | "color" | "accessory">;

export function place(
  point: Point,
  level: Level,
  node: string,
  pose: GoalPose,
  facing: number,
  carry: boolean,
  detail: string,
  member: Member,
): VisualBot {
  return {
    id: member.id,
    name: member.name,
    department: member.department,
    color: member.color,
    accessory: member.accessory,
    pose,
    level,
    x: point.x,
    z: point.z,
    node,
    facing,
    carry,
    detail,
  };
}

export function atSeat(seat: Seat, detail: string, member: Member): VisualBot {
  return place(seat, seat.level, seat.node, "lounge", seat.facing, false, detail, member);
}

export function atDesk(zone: Zone, pose: GoalPose, detail: string, member: Member): VisualBot {
  if (pose === "error" || pose === "stand") {
    return place(zone.stand, zone.level, zone.node, pose, lookAt(zone.stand, zone.laptop), false, detail, member);
  }
  return place(zone.seat, zone.level, zone.node, pose, zone.facing, false, detail, member);
}

export function visiting(target: Zone, detail: string, member: Member): VisualBot {
  return place(target.visitor, target.level, target.node, "stand", lookAt(target.visitor, target.seat), true, detail, member);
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
    const seat = input.plan.seats[index % input.plan.seats.length]!;

    if (!snap || !zone) return atSeat(seat, "", member);
    const eff = effectiveState(snap.state, snap.updatedAt, input.now);
    if (eff === "idle") return atSeat(seat, "", member);

    const detail = [eff, snap.text, snap.task].filter((part) => part && part.length > 0).join(" · ");
    if ((eff === "working" || eff === "waiting") && snap.handoffTo && snap.handoffTo !== member.id) {
      const target = input.plan.zoneById.get(snap.handoffTo);
      if (target) return visiting(target, detail, member);
    }
    if (eff === "done") return atSeat(seat, detail, member);
    const pose: GoalPose = eff === "working" ? "work" : eff === "error" ? "error" : "sit";
    return atDesk(zone, pose, detail, member);
  });
}
