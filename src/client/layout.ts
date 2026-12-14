import type { TeamMember } from "../shared/types";

export interface Point {
  x: number;
  z: number;
}

export const WORLD = { width: 28, depth: 20 };
export const SPARE_COUNT = 4;

export const CORNER = { x0: -14, x1: -3.15, z0: -10, z1: -2 };
export const DOOR_OUT: Point = { x: -2.45, z: -5.35 };
export const DOOR_IN: Point = { x: -3.95, z: -5.35 };

export function lookAt(from: Point, to: Point): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function insideCorner(x: number, z: number): boolean {
  return x > CORNER.x0 + 0.4 && x < CORNER.x1 - 0.2 && z > CORNER.z0 + 0.4 && z < CORNER.z1 - 0.25;
}

export interface Zone {
  id: string | null;
  label: string | null;
  kind: "corner" | "floor";
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  labelAt: Point | null;
  desk: Point;
  stand: Point;
  visitor: Point;
  facing: number;
}

export interface OfficePlan {
  zones: Zone[];
  spares: Zone[];
  seats: Point[];
  zoneById: Map<string, Zone>;
}

function cornerZone(bot: TeamMember): Zone {
  const desk = { x: -8.6, z: -8.15 };
  const stand = { x: -8.6, z: -6.85 };
  const visitor = { x: -6.15, z: -6.2 };
  return {
    id: bot.id,
    label: bot.department,
    kind: "corner",
    x0: -13.35,
    x1: -3.55,
    z0: -9.45,
    z1: -2.55,
    labelAt: { x: -8.7, z: -4.35 },
    desk,
    stand,
    visitor,
    facing: lookAt(stand, desk),
  };
}

function floorZone(index: number, bot: TeamMember | null): Zone {
  const col = index % 4;
  const row = Math.floor(index / 4);
  const x = -9 + col * 6;
  const deskZ = -0.2 + row * 2.4;
  const desk = { x, z: deskZ };
  const stand = { x, z: deskZ + 0.95 };
  const visitor = { x: x + 0.9, z: deskZ + 0.55 };
  return {
    id: bot?.id ?? null,
    label: bot?.department ?? null,
    kind: "floor",
    x0: x - 2.6,
    x1: x + 2.6,
    z0: deskZ - 0.75,
    z1: deskZ + 2.15,
    labelAt: bot ? { x, z: deskZ + 1.75 } : null,
    desk,
    stand,
    visitor,
    facing: lookAt(stand, desk),
  };
}

export function loungeSeats(): Point[] {
  return [
    { x: -7.4, z: 6.7 },
    { x: -9.15, z: 7.75 },
    { x: -7.05, z: 6.55 },
    { x: -5.0, z: 7.7 },
    { x: -3.15, z: 6.45 },
    { x: -11.3, z: 8.7 },
    { x: -8.5, z: 8.95 },
    { x: -5.9, z: 8.65 },
  ];
}

export function inwardFacing(seat: Point): number {
  return lookAt(seat, { x: -2, z: 3 });
}

/** The first team entry keeps the glass corner office. Later entries fill spare desks in order. */
export function layoutTeam(team: TeamMember[]): OfficePlan {
  const zones: Zone[] = [];
  const spares: Zone[] = [];
  if (team[0]) zones.push(cornerZone(team[0]));
  const extras = team.slice(1);
  const count = Math.max(SPARE_COUNT, extras.length);
  for (let i = 0; i < count; i++) {
    const zone = floorZone(i, extras[i] ?? null);
    if (zone.id) zones.push(zone);
    else spares.push(zone);
  }
  return {
    zones,
    spares,
    seats: loungeSeats(),
    zoneById: new Map(zones.filter((zone) => zone.id).map((zone) => [zone.id as string, zone])),
  };
}

export function route(from: Point, to: Point): Point[] {
  const startInside = insideCorner(from.x, from.z);
  const endInside = insideCorner(to.x, to.z);
  const pts: Point[] = [];
  if (startInside && !endInside) pts.push({ ...DOOR_IN }, { ...DOOR_OUT });
  else if (!startInside && endInside) pts.push({ ...DOOR_OUT }, { ...DOOR_IN });
  pts.push({ x: to.x, z: to.z });
  return pts;
}
