import type { TeamMember } from "../shared/types";

/**
 * A two-storey house, 8 m wide (x) by 10 m deep (z). The front door is on +z.
 * Ground floor: living room, kitchen, dining, study, bath, entry hall, stairs.
 * Upper floor: two bedrooms, master bedroom, walk-in closet, bath, hall, balcony.
 */

export interface Point {
  x: number;
  z: number;
}

export type Level = 0 | 1;

export interface Spot extends Point {
  level: Level;
}

/** Floor height of each level (top of the finished floor). */
export const LEVEL_Y: Record<Level, number> = { 0: 0, 1: 3 };
export const GROUND_WALL_H = 2.8;
export const UPPER_WALL_H = 2.6;
export const SLAB = 0.2;
/** Seat height of every chair and sofa in the house. */
export const SEAT_H = 0.44;
/** Desk and dining-table top height. */
export const DESK_H = 0.72;

export const HOUSE = { x0: -4, x1: 4, z0: -5, z1: 5, upperZ1: 4 };

/** Straight stair run on the ground floor, climbing toward +x. */
export const STAIR = { x0: -3.4, x1: -0.2, z0: 0.3, z1: 1.3, steps: 15 };
/** Opening in the upper slab above the stair. */
export const STAIR_VOID = { x0: -3.4, x1: -0.2, z0: 0.3, z1: 1.35 };

export function lookAt(from: Point, to: Point): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/* ------------------------------------------------------------------ */
/* Walking graph                                                       */
/* ------------------------------------------------------------------ */

export interface NavNode extends Point {
  y: number;
}

/**
 * Doorways and hallway points. Every edge is a straight line that clears walls,
 * so a route is just the node path plus the final spot.
 */
export const NAV: Record<string, NavNode> = {
  // Ground floor.
  living: { x: -1.6, z: -1.0, y: 0 },
  sofaFront: { x: -1.75, z: -2.8, y: 0 },
  stairApproach: { x: -3.7, z: -0.3, y: 0 },
  stairFoot: { x: -3.4, z: 0.8, y: 0 },
  hall0: { x: 0.45, z: 0.3, y: 0 },
  entry: { x: -0.4, z: 2.6, y: 0 },
  studyDoor: { x: 0.6, z: 1.85, y: 0 },
  study: { x: 1.6, z: 1.9, y: 0 },
  diningNorth: { x: 1.3, z: -1.6, y: 0 },
  kitchen: { x: 2.4, z: -3.2, y: 0 },
  // Stair head and upper floor.
  stairHead: { x: -0.2, z: 0.8, y: 3 },
  landing: { x: 0.2, z: 0.8, y: 3 },
  hall1: { x: 0.6, z: -0.7, y: 3 },
  bed3Door: { x: 0.8, z: -1.25, y: 3 },
  bed3: { x: 0.8, z: -2.1, y: 3 },
  bed2Door: { x: -0.8, z: -1.25, y: 3 },
  bed2: { x: -0.8, z: -2.1, y: 3 },
  masterDoor: { x: 0.6, z: 1.05, y: 3 },
  master: { x: 0.6, z: 1.9, y: 3 },
  balconyDoor: { x: 1.1, z: 3.4, y: 3 },
  balcony: { x: 1.1, z: 4.5, y: 3 },
};

const EDGES: Array<[string, string]> = [
  ["living", "sofaFront"],
  ["living", "stairApproach"],
  ["living", "hall0"],
  ["stairApproach", "stairFoot"],
  ["stairFoot", "stairHead"],
  ["stairHead", "landing"],
  ["hall0", "entry"],
  ["hall0", "studyDoor"],
  ["entry", "studyDoor"],
  ["studyDoor", "study"],
  ["hall0", "diningNorth"],
  ["diningNorth", "kitchen"],
  ["landing", "hall1"],
  ["landing", "masterDoor"],
  ["hall1", "bed3Door"],
  ["bed3Door", "bed3"],
  ["hall1", "bed2Door"],
  ["bed2Door", "bed2"],
  ["masterDoor", "master"],
  ["master", "balconyDoor"],
  ["balconyDoor", "balcony"],
];

const NEIGHBOURS = (() => {
  const map = new Map<string, string[]>();
  for (const id of Object.keys(NAV)) map.set(id, []);
  for (const [a, b] of EDGES) {
    map.get(a)!.push(b);
    map.get(b)!.push(a);
  }
  return map;
})();

/** Node ids from `from` to `to`, both included. Breadth-first: the graph is a tree of short hops. */
export function navPath(from: string, to: string): string[] {
  if (from === to) return [from];
  const prev = new Map<string, string>([[from, from]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift()!;
    for (const next of NEIGHBOURS.get(here) ?? []) {
      if (prev.has(next)) continue;
      prev.set(next, here);
      if (next === to) {
        const path = [to];
        let step = to;
        while (step !== from) {
          step = prev.get(step)!;
          path.unshift(step);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return [from, to];
}

/* ------------------------------------------------------------------ */
/* Stations and seats                                                  */
/* ------------------------------------------------------------------ */

export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Station {
  level: Level;
  /** Chair centre: a working bot sits here. */
  seat: Point;
  /** Seated facing, toward the desk. */
  facing: number;
  /** Laptop on the desk in front of the seat. */
  laptop: Point;
  /** Beside the chair, used for the error pose. */
  stand: Point;
  /** Where a handoff visitor stands. */
  visitor: Point;
  /** Nav node next to the station. */
  node: string;
  /** Desk against a wall, or null when the station is a dining-table place. */
  desk: (Rect & { rotation: number }) | null;
  /** Rug that carries the department name, if the station has one. */
  rug: Rect | null;
}

/** TOWA's desk in bedroom 3, under the north window. */
const LEAD: Station = {
  level: 1,
  seat: { x: 1.1, z: -3.97 },
  facing: Math.PI,
  laptop: { x: 1.1, z: -4.39 },
  stand: { x: 0.45, z: -3.7 },
  visitor: { x: 1.85, z: -3.55 },
  node: "bed3",
  desk: { x: 1.1, z: -4.6, w: 1.5, d: 0.65, rotation: 0 },
  rug: { x: 2.0, z: -2.65, w: 2.8, d: 1.2 },
};

/** Spare stations, in the order later team entries take them. */
const SPARES: Station[] = [
  {
    level: 1,
    seat: { x: -1.5, z: -3.97 },
    facing: Math.PI,
    laptop: { x: -1.5, z: -4.39 },
    stand: { x: -0.85, z: -3.7 },
    visitor: { x: -0.75, z: -3.35 },
    node: "bed2",
    desk: { x: -1.5, z: -4.6, w: 1.4, d: 0.65, rotation: 0 },
    rug: { x: -1.2, z: -2.9, w: 1.4, d: 0.9 },
  },
  {
    level: 0,
    seat: { x: 3.0, z: 3.1 },
    facing: Math.PI / 2,
    laptop: { x: 3.42, z: 3.1 },
    stand: { x: 2.75, z: 2.45 },
    visitor: { x: 2.6, z: 3.85 },
    node: "study",
    desk: { x: 3.62, z: 3.1, w: 1.4, d: 0.62, rotation: -Math.PI / 2 },
    rug: { x: 2.25, z: 3.1, w: 1.2, d: 1.8 },
  },
  ...[2.1, 2.9].map(
    (x): Station => ({
      level: 0,
      seat: { x, z: 0.15 },
      facing: Math.PI,
      laptop: { x, z: -0.27 },
      stand: { x: x + 0.35, z: 0.7 },
      visitor: { x: x - 0.4, z: 0.7 },
      node: "hall0",
      desk: null,
      rug: null,
    }),
  ),
  ...[2.1, 2.9].map(
    (x): Station => ({
      level: 0,
      seat: { x, z: -1.35 },
      facing: 0,
      laptop: { x, z: -0.93 },
      stand: { x: x + 0.35, z: -1.9 },
      visitor: { x: x - 0.4, z: -1.9 },
      node: "diningNorth",
      desk: null,
      rug: null,
    }),
  ),
];

export const STATIONS: Station[] = [LEAD, ...SPARES];

export interface Seat extends Spot {
  facing: number;
  node: string;
}

/** Sofa and armchairs in the living room, then the balcony chairs. Idle bots sit here. */
export const SEATS: Seat[] = [
  { x: -1.08, z: -2.8, level: 0, facing: -Math.PI / 2, node: "sofaFront" },
  { x: -1.08, z: -3.5, level: 0, facing: -Math.PI / 2, node: "sofaFront" },
  { x: -1.08, z: -2.1, level: 0, facing: -Math.PI / 2, node: "sofaFront" },
  { x: -2.6, z: -4.25, level: 0, facing: 0, node: "sofaFront" },
  { x: -2.6, z: -1.35, level: 0, facing: Math.PI, node: "living" },
  { x: 0.45, z: 4.55, level: 1, facing: Math.PI / 2, node: "balcony" },
  { x: 1.75, z: 4.55, level: 1, facing: -Math.PI / 2, node: "balcony" },
];

/* ------------------------------------------------------------------ */
/* Team layout                                                         */
/* ------------------------------------------------------------------ */

export interface Zone extends Station {
  id: string | null;
  label: string | null;
  kind: "lead" | "desk";
}

export interface OfficePlan {
  zones: Zone[];
  spares: Zone[];
  seats: Seat[];
  zoneById: Map<string, Zone>;
}

export const SPARE_COUNT = SPARES.length;

/** The first team entry keeps TOWA's bedroom desk. Later entries take spare stations in order. */
export function layoutTeam(team: TeamMember[]): OfficePlan {
  const zones: Zone[] = [];
  const spares: Zone[] = [];
  STATIONS.forEach((station, index) => {
    const bot = team[index] ?? null;
    const zone: Zone = {
      ...station,
      id: bot?.id ?? null,
      label: bot?.department ?? null,
      kind: index === 0 ? "lead" : "desk",
    };
    if (zone.id) zones.push(zone);
    else spares.push(zone);
  });
  return {
    zones,
    spares,
    seats: SEATS,
    zoneById: new Map(zones.map((zone) => [zone.id as string, zone])),
  };
}

export interface Waypoint extends NavNode {
  node: string | null;
}

/**
 * Walk from `fromNode` (the last doorway or hall point the bot passed) to a spot
 * next to `toNode`. The first waypoint is `fromNode` itself, so a bot that stands
 * between two nodes first steps back onto the graph.
 */
export function route(fromNode: string, toNode: string, to: Spot): Waypoint[] {
  const pts: Waypoint[] = navPath(fromNode, toNode).map((id) => ({ ...NAV[id]!, node: id }));
  pts.push({ x: to.x, z: to.z, y: LEVEL_Y[to.level], node: null });
  return pts;
}
