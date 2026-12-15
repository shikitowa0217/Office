import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  type Material,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";
import {
  armchair,
  bathtub,
  bed,
  bistroTable,
  cooktop,
  createHousePalette,
  deskClutter,
  diningTable,
  hedge,
  laptop,
  nightstand,
  sakuraTree,
  shoeCabinet,
  toilet,
  tvUnit,
  vanity,
  wallCabinets,
  wardrobe,
  woodChair,
  writingDesk,
  type HousePalette,
} from "./furniture";
import {
  GROUND_WALL_H,
  HOUSE,
  LEVEL_Y,
  SLAB,
  STAIR,
  STAIR_VOID,
  UPPER_WALL_H,
  type Level,
  type OfficePlan,
  type Point,
  type Zone,
} from "./layout";
import { bookshelf, coffeeTable, counterRun, floorLamp, fridge, plant, sideboard, sofa, solid, type Palette } from "./props";
import { grassTexture, plankTexture, posterTexture, rugTexture, tileTexture } from "./textures";

/** Outer walls on the camera side are cut down so the rooms stay visible, like a dollhouse. */
const CUT_H = 1.05;
const OUTER_T = 0.14;
const INNER_T = 0.1;
const GRADE = -0.15;

export interface StationScreen {
  level: Level;
  seat: Point;
  screen: MeshStandardMaterial;
}

export interface HouseView {
  /** One root per storey. Each root keeps an identity transform so static meshes can be baked into it. */
  levels: Record<Level, Group>;
  outdoor: Group;
  screens: StationScreen[];
}

export interface HouseScreens {
  usage: Texture;
  map: Texture;
  lead: Texture;
  idle: Texture;
}

interface Opening {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

const door = (from: number, to: number, top = 2.1): Opening => ({ from, to, bottom: 0, top });
const win = (from: number, to: number, bottom = 0.9, top = 2.1): Opening => ({ from, to, bottom, top });

interface WallSpec {
  axis: "x" | "z";
  at: number;
  from: number;
  to: number;
  openings?: Opening[];
  outer?: boolean;
  cut?: boolean;
}

class Builder {
  constructor(
    readonly pal: Palette,
    readonly hp: HousePalette,
  ) {}

  box(parent: Object3D, w: number, h: number, d: number, mat: Material, x: number, y: number, z: number, cast = true): Mesh {
    const m = new Mesh(new BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** A wall piece spanning [a, b] along the run, from y0 to y1. */
  piece(parent: Object3D, spec: WallSpec, t: number, a: number, b: number, y0: number, y1: number, base: number) {
    if (b - a < 0.005 || y1 - y0 < 0.005) return;
    const len = b - a;
    const mid = (a + b) / 2;
    const h = y1 - y0;
    if (spec.axis === "x") this.box(parent, len, h, t, this.hp.wallPaint, mid, base + y0 + h / 2, spec.at);
    else this.box(parent, t, h, len, this.hp.wallPaint, spec.at, base + y0 + h / 2, mid);
    if (y0 === 0) {
      const bb = spec.axis === "x" ? [len, 0.09, t + 0.025] : [t + 0.025, 0.09, len];
      const pos = spec.axis === "x" ? [mid, base + 0.045, spec.at] : [spec.at, base + 0.045, mid];
      this.box(parent, bb[0]!, bb[1]!, bb[2]!, this.pal.baseboard, pos[0]!, pos[1]!, pos[2]!, false);
    }
  }

  /** Thin trim box along the wall run, centred on the wall plane. */
  trim(parent: Object3D, spec: WallSpec, t: number, a: number, b: number, y0: number, y1: number, base: number, mat: Material) {
    const len = b - a;
    const mid = (a + b) / 2;
    const h = y1 - y0;
    if (spec.axis === "x") this.box(parent, len, h, t, mat, mid, base + y0 + h / 2, spec.at, false);
    else this.box(parent, t, h, len, mat, spec.at, base + y0 + h / 2, mid, false);
  }

  wall(parent: Object3D, level: Level, spec: WallSpec) {
    const base = LEVEL_Y[level];
    const fullH = level === 0 ? GROUND_WALL_H : UPPER_WALL_H;
    const h = spec.cut ? CUT_H : fullH;
    const t = spec.outer ? OUTER_T : INNER_T;
    const openings = [...(spec.openings ?? [])]
      .filter((o) => o.bottom < h)
      .sort((p, q) => p.from - q.from);
    let cursor = spec.from;
    for (const o of openings) {
      this.piece(parent, spec, t, cursor, o.from, 0, h, base);
      this.piece(parent, spec, t, o.from, o.to, 0, o.bottom, base);
      if (o.top < h) this.piece(parent, spec, t, o.from, o.to, o.top, h, base);
      const top = Math.min(o.top, h);
      // Frame: jambs, head, and for windows a sill and glass.
      this.trim(parent, spec, t + 0.03, o.from - 0.04, o.from, o.bottom, top, base, this.hp.trim);
      this.trim(parent, spec, t + 0.03, o.to, o.to + 0.04, o.bottom, top, base, this.hp.trim);
      if (o.top < h) this.trim(parent, spec, t + 0.03, o.from - 0.04, o.to + 0.04, o.top, o.top + 0.05, base, this.hp.trim);
      if (o.bottom > 0) {
        this.trim(parent, spec, t + 0.08, o.from - 0.06, o.to + 0.06, o.bottom - 0.03, o.bottom, base, this.hp.trim);
        const glassTop = Math.min(o.top, h);
        if (glassTop - o.bottom > 0.05) {
          const g = new Mesh(
            spec.axis === "x" ? new BoxGeometry(o.to - o.from, glassTop - o.bottom, 0.012) : new BoxGeometry(0.012, glassTop - o.bottom, o.to - o.from),
            this.pal.glass,
          );
          g.position.set(
            spec.axis === "x" ? (o.from + o.to) / 2 : spec.at,
            base + (o.bottom + glassTop) / 2,
            spec.axis === "x" ? spec.at : (o.from + o.to) / 2,
          );
          g.renderOrder = 2;
          parent.add(g);
          if (o.top <= h) {
            this.trim(parent, spec, 0.04, (o.from + o.to) / 2 - 0.02, (o.from + o.to) / 2 + 0.02, o.bottom, glassTop, base, this.hp.trim);
          }
        }
      }
      cursor = o.to;
    }
    this.piece(parent, spec, t, cursor, spec.to, 0, h, base);
    // Dark cut cap: the dollhouse section line.
    const len = spec.to - spec.from;
    const mid = (spec.from + spec.to) / 2;
    if (spec.axis === "x") this.box(parent, len + t, 0.025, t + 0.004, this.pal.wallCap, mid, base + h + 0.012, spec.at, false);
    else this.box(parent, t + 0.004, 0.025, len + t, this.pal.wallCap, spec.at, base + h + 0.012, mid, false);
  }

  /** A floor finish laid as a plane, with UVs in metres so repeating textures keep their scale. */
  floor(parent: Object3D, x0: number, z0: number, x1: number, z1: number, y: number, mat: Material, metresPerTile: number) {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = new PlaneGeometry(w, d);
    const uv = geo.getAttribute("uv") as BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x0 + uv.getX(i) * w) / metresPerTile, (z0 + (1 - uv.getY(i)) * d) / metresPerTile);
    }
    const m = new Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x0 + w / 2, y, z0 + d / 2);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** A rug: the texture covers it once, text readable from the front (+z). */
  rug(parent: Object3D, x: number, z: number, w: number, d: number, y: number, mat: Material) {
    const m = new Mesh(new PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  place(parent: Object3D, obj: Object3D, x: number, y: number, z: number, rotation = 0) {
    obj.position.set(x, obj.position.y + y, z);
    obj.rotation.y = rotation;
    parent.add(obj);
    return obj;
  }
}

export function buildHouse(renderer: WebGLRenderer, pal: Palette, plan: OfficePlan, screens: HouseScreens): HouseView {
  const hp = createHousePalette();
  const b = new Builder(pal, hp);
  const ground = new Group();
  const upper = new Group();
  const outdoor = new Group();
  const y1 = LEVEL_Y[1];

  const oakMat = new MeshStandardMaterial({ map: plankTexture(renderer, "#c9a27a", 0x0a1), roughness: 0.6 });
  const tileMat = new MeshStandardMaterial({ map: tileTexture(renderer, "#e9e6e0", "#c9c4bb", 4, 0x0b2), roughness: 0.35 });
  const bathTileMat = new MeshStandardMaterial({ map: tileTexture(renderer, "#d8e2e6", "#b3c0c6", 6, 0x0c3), roughness: 0.3 });
  const deckMat = new MeshStandardMaterial({ map: plankTexture(renderer, "#9a7656", 0x0d4), roughness: 0.75 });
  const grassMat = new MeshStandardMaterial({ map: grassTexture(renderer), roughness: 1 });
  const slabEdge = hp.wallPaint;

  /* ---------------- Ground and garden ---------------- */
  b.floor(outdoor, -40, -40, 40, 40, GRADE, grassMat, 4);
  b.box(outdoor, 8.1, -GRADE, 10.1, slabEdge, 0, GRADE / 2, 0);
  b.box(outdoor, 2.0, 0.08, 0.9, hp.pathStone, -0.4, -0.04, 5.5);
  b.box(outdoor, 2.0, 0.07, 0.35, hp.pathStone, -0.4, GRADE + 0.035, 6.12);
  for (let i = 0; i < 7; i++) {
    const stone = new Mesh(new CylinderGeometry(0.34, 0.36, 0.04, 14), hp.pathStone);
    stone.position.set(-0.4 + (i % 2 ? 0.15 : -0.15), GRADE + 0.02, 6.8 + i * 0.75);
    stone.scale.z = 0.75;
    stone.receiveShadow = true;
    outdoor.add(stone);
  }
  b.place(outdoor, sakuraTree(hp, 11, 1.15), -6.8, GRADE, 6.4);
  b.place(outdoor, sakuraTree(hp, 23, 1.0), 6.9, GRADE, -3.2);
  b.place(outdoor, sakuraTree(hp, 37, 1.25), -6.6, GRADE, -6.2);
  b.place(outdoor, sakuraTree(hp, 53, 0.9), 8.6, GRADE, 9.5);
  b.place(outdoor, hedge(hp, 2.6, 5), 2.6, GRADE, 5.75);
  b.place(outdoor, hedge(hp, 2.0, 9), -2.9, GRADE, 5.75);
  b.place(outdoor, hedge(hp, 4.5, 13), 4.6, GRADE, 1.5, Math.PI / 2);

  /* ---------------- Ground floor ---------------- */
  b.floor(ground, -4, -5, 4, 5, 0.001, oakMat, 2);
  b.floor(ground, 1, -5, 4, -2, 0.002, tileMat, 1.2);
  b.floor(ground, -4, 1.4, -1.8, 5, 0.002, bathTileMat, 0.9);
  b.floor(ground, -1.8, 4.0, 1, 5, 0.002, tileMat, 1.2);

  const W0: WallSpec[] = [
    { axis: "x", at: HOUSE.z0, from: -4, to: 4, outer: true, openings: [win(-3.2, -1.6)] },
    { axis: "z", at: HOUSE.x0, from: -5, to: 5, outer: true, openings: [win(-4.6, -3.6), win(3.0, 3.8, 1.3, 2.0)] },
    { axis: "z", at: HOUSE.x1, from: -5, to: 5, outer: true, cut: true, openings: [win(-4.0, -2.8, 1.15, 2.0), win(-1.6, 0.4), win(2.2, 3.9, 1.0, 2.1)] },
    { axis: "x", at: HOUSE.z1, from: -4, to: 4, outer: true, cut: true, openings: [door(-0.9, 0.1)] },
    { axis: "z", at: 1, from: -5, to: -2.4 },
    { axis: "x", at: 1.4, from: -4, to: -0.2 },
    { axis: "z", at: -1.8, from: 1.4, to: 5, openings: [door(2.0, 2.85)] },
    { axis: "x", at: 1.0, from: 1, to: 4 },
    { axis: "z", at: 1, from: 1, to: 5, openings: [door(1.4, 2.3)] },
  ];
  for (const spec of W0) b.wall(ground, 0, spec);

  buildStair(b, ground, upper);

  // Living room.
  const tvScreen = new MeshBasicMaterial({ map: screens.usage });
  b.place(ground, tvUnit(pal, tvScreen), -3.7, 0, -2.8, Math.PI / 2);
  b.place(ground, sofa(pal, pal.fabricSage, 2.4), -1.0, 0, -2.8, -Math.PI / 2);
  b.place(ground, coffeeTable(pal), -2.55, 0, -2.8);
  b.place(ground, armchair(pal, pal.fabricRust), -2.6, 0, -4.25, 0);
  b.place(ground, armchair(pal, pal.fabricRust), -2.6, 0, -1.35, Math.PI);
  const livingRug = new MeshStandardMaterial({ map: rugTexture(renderer, 2.6, 2.0, "#e6d8c6", "#b98f86", null), roughness: 1 });
  b.rug(ground, -2.0, -2.8, 2.6, 2.0, 0.004, livingRug);
  b.place(ground, plant(pal, 1.1, 101, true), -3.6, 0, -4.6);
  b.place(ground, floorLamp(pal), 0.55, 0, -4.55);
  b.place(ground, sideboard(pal, 1.4, 0.75, 0.4), 0.73, 0, -3.3, -Math.PI / 2);
  b.place(ground, plant(pal, 0.75, 202), 0.6, 0, -0.35);
  const map = new Mesh(new PlaneGeometry(1.2, 0.75), new MeshBasicMaterial({ map: screens.map }));
  map.position.set(0.944, 1.65, -3.3);
  map.rotation.y = -Math.PI / 2;
  ground.add(map);
  b.box(ground, 0.02, 0.83, 1.28, pal.walnut, 0.955, 1.65, -3.3);

  // Kitchen.
  b.place(ground, counterRun(pal, 2.1), 2.15, 0, -4.63);
  b.place(ground, cooktop(pal), 2.65, 0, -4.66);
  b.place(ground, wallCabinets(hp, 2.1), 2.15, 0, -4.76);
  b.place(ground, fridge(pal), 3.6, 0, -4.6);
  b.place(ground, counterRun(pal, 1.6), 3.63, 0, -3.1, -Math.PI / 2);

  // Dining.
  b.place(ground, diningTable(pal, 1.5, 0.9), 2.5, 0, -0.6);

  // Study.
  b.place(ground, bookshelf(pal, 1.6, 1.9, 17), 2.5, 0, 1.24);
  b.place(ground, plant(pal, 0.9, 303, true), 1.35, 0, 4.6);

  // Bath (ground floor).
  b.place(ground, toilet(hp), -3.65, 0, 3.0, Math.PI / 2);
  b.place(ground, vanity(pal, hp, 1.0), -2.9, 0, 1.7);
  b.box(ground, 1.1, 0.06, 1.0, hp.porcelain, -3.35, 0.03, 4.4);
  const showerGlass = new Mesh(new BoxGeometry(0.012, 2.0, 1.0), hp.glassRail);
  showerGlass.position.set(-2.8, 1.0, 4.4);
  showerGlass.renderOrder = 2;
  ground.add(showerGlass);

  // Entry.
  b.place(ground, shoeCabinet(pal, hp, 1.0), -1.6, 0, 4.4, Math.PI / 2);
  b.place(ground, plant(pal, 0.8, 404), 0.65, 0, 4.6);

  const groundLight = new PointLight(0xffe3c0, 5, 9, 1.6);
  groundLight.position.set(-0.5, 2.5, -1.2);
  const groundLight2 = new PointLight(0xffe3c0, 3, 7, 1.6);
  groundLight2.position.set(1.5, 2.5, 3.0);
  ground.add(groundLight, groundLight2);

  /* ---------------- Upper slab ---------------- */
  const slabY = y1 - SLAB / 2;
  const V = STAIR_VOID;
  const slabParts: Array<[number, number, number, number]> = [
    [-4, -5, 4, V.z0],
    [-4, V.z1, 4, HOUSE.z1],
    [-4, V.z0, V.x0, V.z1],
    [V.x1, V.z0, 4, V.z1],
  ];
  for (const [x0, z0, x1, z1] of slabParts) {
    b.box(upper, x1 - x0, SLAB, z1 - z0, slabEdge, (x0 + x1) / 2, slabY, (z0 + z1) / 2);
    const zTop = Math.min(z1, HOUSE.upperZ1);
    if (zTop > z0) b.floor(upper, x0, z0, x1, zTop, y1 + 0.001, oakMat, 2);
  }
  b.floor(upper, -4, HOUSE.upperZ1, 4, HOUSE.z1, y1 + 0.001, deckMat, 2);
  b.floor(upper, 1.5, -1.6, 4, 1.4, y1 + 0.002, bathTileMat, 0.9);

  /* ---------------- Upper floor ---------------- */
  const W1: WallSpec[] = [
    { axis: "x", at: HOUSE.z0, from: -4, to: 4, outer: true, openings: [win(-2.2, -0.8, 1.0), win(0.4, 1.8, 1.0), win(2.4, 3.4, 1.0)] },
    { axis: "z", at: HOUSE.x0, from: -5, to: HOUSE.upperZ1, outer: true, openings: [win(-2.5, -1.8), win(-1.2, -0.2)] },
    { axis: "z", at: HOUSE.x1, from: -5, to: HOUSE.upperZ1, outer: true, cut: true, openings: [win(-2.9, -2.0), win(-0.8, 0.4, 1.3, 2.0), win(2.0, 3.2)] },
    { axis: "x", at: HOUSE.upperZ1, from: -4, to: 4, outer: true, cut: true, openings: [door(0.4, 1.8, 2.2)] },
    { axis: "z", at: 0, from: -5, to: -1.6 },
    { axis: "x", at: -1.6, from: -4, to: 4, openings: [door(-1.2, -0.4), door(0.4, 1.2)] },
    { axis: "z", at: 1.5, from: -1.6, to: 1.4, openings: [door(-0.6, 0.2)] },
    { axis: "x", at: 1.4, from: -4, to: 4, openings: [door(0.2, 1.0)] },
    { axis: "z", at: -1.8, from: 1.4, to: HOUSE.upperZ1, openings: [door(2.0, 2.8)] },
  ];
  for (const spec of W1) b.wall(upper, 1, spec);

  // Balcony rail.
  railing(b, upper, "x", HOUSE.z1 - 0.04, -4, 4, y1);
  railing(b, upper, "z", HOUSE.x0 + 0.04, HOUSE.upperZ1, HOUSE.z1, y1);
  railing(b, upper, "z", HOUSE.x1 - 0.04, HOUSE.upperZ1, HOUSE.z1, y1);
  b.place(upper, bistroTable(pal), 1.1, y1, 4.55);
  b.place(upper, woodChair(pal, pal.fabricBlue), 0.45, y1, 4.55, Math.PI / 2);
  b.place(upper, woodChair(pal, pal.fabricBlue), 1.75, y1, 4.55, -Math.PI / 2);
  b.place(upper, plant(pal, 0.95, 505, true), -3.5, y1, 4.5);
  b.place(upper, plant(pal, 0.85, 606), 3.5, y1, 4.5);

  // Bedroom 3: TOWA's room.
  b.place(upper, bed(pal, hp, hp.duvetPink, 1.4, 2.0), 2.95, y1, -4.05, -Math.PI / 2);
  b.place(upper, nightstand(pal), 3.7, y1, -3.05, -Math.PI / 2);
  b.place(upper, wardrobe(pal, hp, 1.2), 0.33, y1, -2.6, Math.PI / 2);
  b.place(upper, plant(pal, 0.85, 707), 3.65, y1, -1.95);
  const poster = new Mesh(new PlaneGeometry(0.6, 0.84), new MeshStandardMaterial({ map: posterTexture(renderer), roughness: 0.6 }));
  poster.position.set(0.056, y1 + 1.6, -3.75);
  poster.rotation.y = Math.PI / 2;
  upper.add(poster);

  // Bedroom 2.
  b.place(upper, bed(pal, hp, hp.duvetLilac, 1.4, 2.0), -2.95, y1, -3.2, Math.PI / 2);
  b.place(upper, nightstand(pal), -3.7, y1, -2.15, Math.PI / 2);
  b.place(upper, wardrobe(pal, hp, 1.2), -0.33, y1, -2.6, -Math.PI / 2);

  // Hall.
  b.place(upper, plant(pal, 0.9, 808, true), -3.6, y1, -1.2);

  // Bath (upper).
  b.place(upper, bathtub(hp, 1.6, 0.75), 3.55, y1, -0.4, Math.PI / 2);
  b.place(upper, toilet(hp), 2.0, y1, -1.3, 0);
  b.place(upper, vanity(pal, hp, 0.9), 2.5, y1, 1.12, Math.PI);

  // Master bedroom and closet.
  b.place(upper, bed(pal, hp, hp.duvetSky, 1.6, 2.0), 2.8, y1, 2.47, 0);
  b.place(upper, nightstand(pal), 1.7, y1, 1.68, 0);
  b.place(upper, nightstand(pal), 3.9, y1, 1.68, 0);
  b.place(upper, plant(pal, 0.95, 909, true), -1.45, y1, 3.6);
  b.place(upper, wardrobe(pal, hp, 2.2), -3.62, y1, 2.7, Math.PI / 2);
  b.place(upper, wardrobe(pal, hp, 1.0, 1.2, 0.45), -2.3, y1, 1.7, 0);

  const upperLight = new PointLight(0xffe3c0, 4, 8, 1.6);
  upperLight.position.set(0.5, y1 + 2.3, -2.6);
  const upperLight2 = new PointLight(0xffe3c0, 3, 7, 1.6);
  upperLight2.position.set(1.0, y1 + 2.3, 2.4);
  upper.add(upperLight, upperLight2);

  /* ---------------- Stations ---------------- */
  const out: StationScreen[] = [];
  const cushions = [pal.fabricBlue, pal.fabricGrey, pal.fabricSage, pal.fabricRust];
  [...plan.zones, ...plan.spares].forEach((zone, index) => {
    const root = zone.level === 0 ? ground : upper;
    const y = LEVEL_Y[zone.level];
    out.push(station(b, root, zone, y, cushions[index % cushions.length]!, zone.kind === "lead" ? screens.lead : screens.idle));
    if (zone.kind === "lead" && zone.desk) {
      b.place(root, deskClutter(pal, hp), zone.desk.x, y, zone.desk.z, zone.desk.rotation);
    }
    if (zone.rug) {
      const lead = zone.kind === "lead";
      const rug = new MeshStandardMaterial({
        map: rugTexture(renderer, zone.rug.w, zone.rug.d, lead ? "#f4dbe0" : "#e3e6ea", lead ? "#8b5a6b" : "#5d6b7d", zone.label),
        roughness: 1,
      });
      b.rug(root, zone.rug.x, zone.rug.z, zone.rug.w, zone.rug.d, y + 0.004, rug);
    }
  });

  solidify(ground);
  solidify(upper);
  solidify(outdoor);
  return { levels: { 0: ground, 1: upper }, outdoor, screens: out };
}

function solidify(root: Group) {
  root.traverse((node) => {
    const m = node as Mesh;
    if (!m.isMesh) return;
    const mat = m.material as Material & { transparent?: boolean };
    if (mat.transparent) {
      m.castShadow = false;
      return;
    }
    m.receiveShadow = true;
  });
}

function station(b: Builder, root: Group, zone: Zone, y: number, cushion: Material, map: Texture): StationScreen {
  if (zone.desk) {
    b.place(root, writingDesk(b.pal, zone.desk.w, zone.desk.d), zone.desk.x, y, zone.desk.z, zone.desk.rotation);
  }
  b.place(root, woodChair(b.pal, cushion), zone.seat.x, y, zone.seat.z, zone.facing);
  const lap = laptop(b.hp, b.pal, map);
  b.place(root, lap.group, zone.laptop.x, y, zone.laptop.z, zone.facing + Math.PI);
  return { level: zone.level, seat: zone.seat, screen: lap.screen };
}

/** Straight stair: solid stepped mass with oak treads, a stringer and a handrail; rails round the void upstairs. */
function buildStair(b: Builder, ground: Group, upper: Group) {
  const { x0, x1, z0, z1, steps } = STAIR;
  const run = (x1 - x0) / steps;
  const rise = LEVEL_Y[1] / steps;
  const width = z1 - z0;
  const zc = (z0 + z1) / 2;
  for (let i = 0; i < steps; i++) {
    const top = rise * (i + 1);
    const x = x0 + run * (i + 0.5);
    b.box(ground, run, top - 0.03, width, b.hp.white, x, (top - 0.03) / 2, zc);
    b.box(ground, run + 0.02, 0.03, width + 0.02, b.pal.oak, x + 0.01, top - 0.015, zc);
  }
  // Handrail on the open (living-room) side: posts and a sloped rail.
  const railMat = b.pal.walnut;
  const slope = Math.atan2(LEVEL_Y[1], x1 - x0);
  const length = Math.hypot(LEVEL_Y[1], x1 - x0);
  const rail = new Mesh(new BoxGeometry(length, 0.05, 0.05), railMat);
  rail.position.set((x0 + x1) / 2, LEVEL_Y[1] / 2 + 0.9, z0 + 0.03);
  rail.rotation.z = slope;
  ground.add(solid(rail));
  for (let i = 0; i <= steps; i += 2) {
    const x = x0 + run * (i + 0.5);
    const top = rise * (i + 1);
    const h = 0.9;
    if (x > x1) break;
    b.box(ground, 0.025, h, 0.025, b.pal.blackMetal, x, top + h / 2, z0 + 0.03);
  }
  // Upstairs: rail around the void.
  railing(b, upper, "x", STAIR_VOID.z0 + 0.03, STAIR_VOID.x0, STAIR_VOID.x1, LEVEL_Y[1]);
  railing(b, upper, "z", STAIR_VOID.x0 + 0.03, STAIR_VOID.z0, STAIR_VOID.z1, LEVEL_Y[1]);
}

/** Glass balustrade with a walnut top rail. */
function railing(b: Builder, parent: Group, axis: "x" | "z", at: number, from: number, to: number, y: number) {
  const len = to - from;
  const mid = (from + to) / 2;
  const glass = new Mesh(axis === "x" ? new BoxGeometry(len, 0.85, 0.015) : new BoxGeometry(0.015, 0.85, len), b.hp.glassRail);
  glass.position.set(axis === "x" ? mid : at, y + 0.47, axis === "x" ? at : mid);
  glass.renderOrder = 2;
  parent.add(glass);
  if (axis === "x") b.box(parent, len + 0.04, 0.05, 0.06, b.pal.walnut, mid, y + 0.92, at);
  else b.box(parent, 0.06, 0.05, len + 0.04, b.pal.walnut, at, y + 0.92, mid);
}
