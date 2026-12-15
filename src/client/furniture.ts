import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Material,
  type Texture,
} from "three";
import { DESK_H, SEAT_H } from "./layout";
import { mesh, rbox, solid, type Palette } from "./props";

/** Materials only the house uses. */
export interface HousePalette {
  wallPaint: MeshStandardMaterial;
  trim: MeshStandardMaterial;
  white: MeshStandardMaterial;
  porcelain: MeshStandardMaterial;
  linen: MeshStandardMaterial;
  duvetPink: MeshStandardMaterial;
  duvetLilac: MeshStandardMaterial;
  duvetSky: MeshStandardMaterial;
  laptopShell: MeshStandardMaterial;
  bark: MeshStandardMaterial;
  blossom: MeshStandardMaterial;
  blossomDeep: MeshStandardMaterial;
  hedge: MeshStandardMaterial;
  pathStone: MeshStandardMaterial;
  glassRail: MeshStandardMaterial;
  water: MeshStandardMaterial;
}

export function createHousePalette(): HousePalette {
  const std = (color: number, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
    Object.assign(new MeshStandardMaterial({ color, roughness, metalness }), extra);
  return {
    wallPaint: std(0xf3ede3, 0.92),
    trim: std(0x5b4334, 0.6),
    white: std(0xf4f2ee, 0.55),
    porcelain: std(0xf7f7f5, 0.18),
    linen: std(0xf5f1ea, 0.95),
    duvetPink: std(0xf2c4cd, 0.95),
    duvetLilac: std(0xc9bfdc, 0.95),
    duvetSky: std(0xbcd3e6, 0.95),
    laptopShell: std(0xb9bcc2, 0.35, 0.7),
    bark: std(0x5a3d32, 0.9),
    blossom: std(0xf8c9d6, 0.75, 0, { emissive: new Color(0x3a1820) }),
    blossomDeep: std(0xee9db3, 0.75, 0, { emissive: new Color(0x2a1018) }),
    hedge: std(0x4f8a45, 0.85),
    pathStone: std(0xc9c2b6, 0.85),
    glassRail: std(0xd5e6ec, 0.05, 0, { transparent: true, opacity: 0.25, depthWrite: false }),
    water: std(0xcfe4ec, 0.05, 0, { transparent: true, opacity: 0.6 }),
  };
}

/* ------------------------------------------------------------------ */
/* Work                                                                */
/* ------------------------------------------------------------------ */

/** Writing desk: the person sits on the +z side. `w` along x, `d` along z. */
export function writingDesk(pal: Palette, w: number, d: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, 0.04, d, 0.01), pal.oak, 0, DESK_H - 0.02, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(new BoxGeometry(0.045, DESK_H - 0.04, 0.045), pal.oak, sx * (w / 2 - 0.05), (DESK_H - 0.04) / 2, sz * (d / 2 - 0.05)));
    }
  }
  // Drawer under the top on the right, back rail on the left.
  g.add(mesh(new BoxGeometry(0.42, 0.12, d - 0.1), pal.oak, w / 2 - 0.28, DESK_H - 0.1, 0));
  g.add(mesh(new BoxGeometry(0.12, 0.015, 0.015), pal.chrome, w / 2 - 0.28, DESK_H - 0.1, d / 2 - 0.045));
  g.add(mesh(new BoxGeometry(w - 0.1, 0.08, 0.02), pal.oak, 0, DESK_H - 0.08, -d / 2 + 0.05));
  return solid(g);
}

/** Wooden chair with a cushion; faces +z (the back is on -z). */
export function woodChair(pal: Palette, cushion: Material): Group {
  const g = new Group();
  const legH = SEAT_H - 0.06;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(mesh(new BoxGeometry(0.035, legH, 0.035), pal.walnut, sx * 0.19, legH / 2, sz * 0.18));
  }
  g.add(mesh(new BoxGeometry(0.44, 0.03, 0.42), pal.walnut, 0, legH + 0.015, 0));
  g.add(mesh(rbox(0.4, 0.03, 0.38, 0.012), cushion, 0, SEAT_H - 0.015, 0.01));
  for (const sx of [-1, 1]) g.add(mesh(new BoxGeometry(0.035, 0.46, 0.035), pal.walnut, sx * 0.19, legH + 0.23, -0.19));
  g.add(mesh(rbox(0.42, 0.2, 0.03, 0.01), pal.walnut, 0, legH + 0.36, -0.19));
  return solid(g);
}

export interface Laptop {
  group: Group;
  screen: MeshStandardMaterial;
}

/** Open laptop; the user sits on the +z side. The screen glows only while someone works. */
export function laptop(hp: HousePalette, pal: Palette, map: Texture): Laptop {
  const g = new Group();
  const screen = new MeshStandardMaterial({
    color: 0x0c0e10,
    roughness: 0.25,
    metalness: 0.1,
    emissive: new Color(0xffffff),
    emissiveMap: map,
    emissiveIntensity: 0,
  });
  g.add(mesh(rbox(0.34, 0.016, 0.24, 0.006), hp.laptopShell, 0, DESK_H + 0.008, 0));
  g.add(mesh(new BoxGeometry(0.29, 0.002, 0.1), pal.plasticDark, 0, DESK_H + 0.017, -0.03));
  g.add(mesh(new BoxGeometry(0.1, 0.002, 0.06), pal.plasticDark, 0, DESK_H + 0.017, 0.07));
  const lid = new Group();
  lid.position.set(0, DESK_H + 0.016, -0.12);
  lid.rotation.x = -0.28;
  lid.add(mesh(rbox(0.34, 0.23, 0.01, 0.005), hp.laptopShell, 0, 0.115, -0.005));
  const panel = new Mesh(new PlaneGeometry(0.31, 0.2), screen);
  panel.position.set(0, 0.118, 0.001);
  lid.add(panel);
  g.add(lid);
  solid(g);
  panel.castShadow = false;
  return { group: g, screen };
}

/** Small things on TOWA's desk: a lamp, a mug, a stack of books, a note pad. */
export function deskClutter(pal: Palette, hp: HousePalette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.06, 0.07, 0.02, 16), pal.blackMetal, -0.55, DESK_H + 0.01, -0.15));
  g.add(mesh(new CylinderGeometry(0.008, 0.008, 0.34, 6), pal.blackMetal, -0.55, DESK_H + 0.18, -0.15));
  const shade = mesh(new CylinderGeometry(0.04, 0.085, 0.1, 16, 1, true), pal.lampShade, -0.5, DESK_H + 0.36, -0.12);
  shade.rotation.z = -0.45;
  g.add(shade);
  g.add(mesh(new CylinderGeometry(0.04, 0.036, 0.09, 14), hp.duvetPink, 0.36, DESK_H + 0.045, 0.02));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(new BoxGeometry(0.2, 0.035, 0.14), pal.books[i * 2]!, 0.52, DESK_H + 0.018 + i * 0.036, -0.12));
  }
  g.add(mesh(new BoxGeometry(0.14, 0.006, 0.2), pal.paper, -0.32, DESK_H + 0.003, 0.05));
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Bedroom                                                             */
/* ------------------------------------------------------------------ */

/** Bed with the headboard on -z. `w` across, `l` long. */
export function bed(pal: Palette, hp: HousePalette, duvet: Material, w: number, l: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w + 0.06, 0.28, l + 0.04, 0.02), pal.walnut, 0, 0.16, 0));
  g.add(mesh(rbox(w + 0.1, 0.95, 0.07, 0.02), pal.walnut, 0, 0.48, -l / 2 - 0.02));
  g.add(mesh(rbox(w - 0.02, 0.18, l - 0.04, 0.05), hp.linen, 0, 0.39, 0));
  g.add(mesh(rbox(w + 0.02, 0.08, l * 0.62, 0.04), duvet, 0, 0.5, l * 0.18));
  const pillows = w > 1.2 ? 2 : 1;
  for (let i = 0; i < pillows; i++) {
    const x = pillows === 1 ? 0 : (i - 0.5) * (w * 0.48);
    const pillow = mesh(rbox(w / pillows - 0.12, 0.12, 0.34, 0.05), hp.linen, x, 0.53, -l / 2 + 0.26);
    pillow.rotation.x = 0.12;
    g.add(pillow);
  }
  return solid(g);
}

export function nightstand(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(rbox(0.45, 0.5, 0.4, 0.015), pal.walnut, 0, 0.25, 0));
  g.add(mesh(new BoxGeometry(0.18, 0.015, 0.015), pal.chrome, 0, 0.36, 0.205));
  g.add(mesh(new CylinderGeometry(0.06, 0.07, 0.03, 14), pal.ceramic, 0.05, 0.515, -0.03));
  g.add(mesh(new CylinderGeometry(0.012, 0.012, 0.2, 6), pal.blackMetal, 0.05, 0.62, -0.03));
  const shade = mesh(new CylinderGeometry(0.08, 0.11, 0.14, 18, 1, true), pal.lampShade, 0.05, 0.75, -0.03);
  g.add(shade);
  solid(g);
  shade.castShadow = false;
  return g;
}

/** Wardrobe facing +z. */
export function wardrobe(pal: Palette, hp: HousePalette, w: number, h = 2.05, d = 0.55): Group {
  const g = new Group();
  g.add(mesh(rbox(w, h, d, 0.015), hp.white, 0, h / 2, 0));
  const doors = Math.max(2, Math.round(w / 0.5));
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    g.add(mesh(new BoxGeometry(w / doors - 0.012, h - 0.08, 0.012), hp.white, x, h / 2, d / 2 + 0.004));
    g.add(mesh(new BoxGeometry(0.015, 0.3, 0.02), pal.walnut, x + (i % 2 ? -1 : 1) * (w / doors / 2 - 0.05), h / 2, d / 2 + 0.02));
  }
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Living, dining, entry                                               */
/* ------------------------------------------------------------------ */

/** Low media cabinet with a wall TV. The TV faces +z. */
export function tvUnit(pal: Palette, screen: Material): Group {
  const g = new Group();
  g.add(mesh(rbox(1.9, 0.42, 0.42, 0.015), pal.walnut, 0, 0.25, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(new BoxGeometry(0.6, 0.34, 0.01), pal.walnut, -0.63 + i * 0.63, 0.25, 0.214));
  g.add(mesh(rbox(1.78, 0.92, 0.05, 0.01), pal.plasticDark, 0, 1.32, -0.15));
  const panel = new Mesh(new PlaneGeometry(1.7, 0.85), screen);
  panel.position.set(0, 1.32, -0.12);
  g.add(panel);
  solid(g);
  panel.castShadow = false;
  return g;
}

/** Boxy armchair facing +z, seat at SEAT_H. */
export function armchair(pal: Palette, mat: Material): Group {
  const g = new Group();
  g.add(mesh(rbox(0.82, 0.26, 0.8, 0.05), mat, 0, 0.2, 0));
  g.add(mesh(rbox(0.58, 0.12, 0.6, 0.05), mat, 0, SEAT_H - 0.06, 0.06));
  g.add(mesh(rbox(0.82, 0.5, 0.16, 0.06), mat, 0, 0.55, -0.32));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.13, 0.32, 0.8, 0.05), mat, sx * 0.345, 0.46, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(mesh(new CylinderGeometry(0.02, 0.015, 0.08, 8), pal.walnut, sx * 0.33, 0.04, sz * 0.32));
  }
  return solid(g);
}

/** Dining table, `w` along x. */
export function diningTable(pal: Palette, w: number, d: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, 0.045, d, 0.012), pal.oak, 0, DESK_H - 0.022, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(mesh(new CylinderGeometry(0.03, 0.022, DESK_H - 0.045, 10), pal.oak, sx * (w / 2 - 0.1), (DESK_H - 0.045) / 2, sz * (d / 2 - 0.1)));
    }
  }
  g.add(mesh(new CylinderGeometry(0.07, 0.05, 0.16, 14), pal.ceramic, 0, DESK_H + 0.08, 0));
  return solid(g);
}

/** Genkan shoe cabinet facing +z. */
export function shoeCabinet(pal: Palette, hp: HousePalette, w: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, 0.9, 0.36, 0.012), hp.white, 0, 0.45, 0));
  g.add(mesh(new BoxGeometry(w + 0.02, 0.03, 0.38), pal.oak, 0, 0.915, 0));
  g.add(mesh(new CylinderGeometry(0.06, 0.05, 0.14, 12), pal.ceramic, w / 2 - 0.15, 1.0, 0));
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Kitchen and bath                                                    */
/* ------------------------------------------------------------------ */

export function wallCabinets(hp: HousePalette, w: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, 0.7, 0.34, 0.012), hp.white, 0, 1.8, 0));
  const doors = Math.round(w / 0.5);
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    g.add(mesh(new BoxGeometry(w / doors - 0.012, 0.66, 0.01), hp.white, x, 1.8, 0.175));
  }
  return solid(g);
}

export function cooktop(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(0.6, 0.012, 0.5), pal.plasticDark, 0, 0.886, 0));
  for (const [x, z] of [
    [-0.15, -0.12],
    [0.15, -0.12],
    [-0.15, 0.12],
    [0.15, 0.12],
  ] as const) {
    g.add(mesh(new CylinderGeometry(0.08, 0.08, 0.004, 20), pal.blackMetal, x, 0.894, z));
  }
  g.add(mesh(new CylinderGeometry(0.11, 0.1, 0.12, 18), pal.steel, 0.15, 0.95, -0.12));
  return solid(g);
}

/** Toilet facing +z. */
export function toilet(hp: HousePalette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.15, 0.12, 0.38, 18), hp.porcelain, 0, 0.19, 0.06));
  const bowl = mesh(new CylinderGeometry(0.19, 0.17, 0.06, 20), hp.porcelain, 0, 0.41, 0.08);
  bowl.scale.z = 1.25;
  g.add(bowl);
  g.add(mesh(rbox(0.38, 0.36, 0.17, 0.03), hp.porcelain, 0, 0.6, -0.2));
  return solid(g);
}

/** Vanity with a basin and mirror, facing +z. */
export function vanity(pal: Palette, hp: HousePalette, w: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, 0.6, 0.45, 0.012), pal.oak, 0, 0.5, 0));
  g.add(mesh(new BoxGeometry(w + 0.02, 0.03, 0.47), hp.porcelain, 0, 0.815, 0));
  const basin = mesh(new CylinderGeometry(0.2, 0.17, 0.1, 22), hp.porcelain, 0, 0.88, 0.02);
  basin.scale.z = 0.8;
  g.add(basin);
  g.add(mesh(new CylinderGeometry(0.012, 0.012, 0.16, 8), pal.chrome, 0, 0.92, -0.17));
  g.add(mesh(new BoxGeometry(w * 0.85, 0.7, 0.02), pal.chrome, 0, 1.55, -0.215));
  return solid(g);
}

/** Bathtub, `l` along x. */
export function bathtub(hp: HousePalette, l: number, w: number): Group {
  const g = new Group();
  g.add(mesh(rbox(l, 0.55, w, 0.06), hp.porcelain, 0, 0.275, 0));
  g.add(mesh(new BoxGeometry(l - 0.16, 0.02, w - 0.16), hp.water, 0, 0.5, 0));
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Balcony and garden                                                  */
/* ------------------------------------------------------------------ */

export function bistroTable(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.3, 0.3, 0.03, 24), pal.oak, 0, DESK_H - 0.015, 0));
  g.add(mesh(new CylinderGeometry(0.025, 0.025, DESK_H - 0.03, 8), pal.blackMetal, 0, (DESK_H - 0.03) / 2, 0));
  g.add(mesh(new CylinderGeometry(0.2, 0.22, 0.02, 20), pal.blackMetal, 0, 0.01, 0));
  g.add(mesh(new CylinderGeometry(0.04, 0.035, 0.08, 12), pal.ceramic, 0.08, DESK_H + 0.04, 0.05));
  return solid(g);
}

const blossomGeo = new IcosahedronGeometry(1, 1);

/** Cherry tree: a leaning trunk, a few limbs, and a cloud of blossom clumps. */
export function sakuraTree(hp: HousePalette, seed: number, scale = 1): Group {
  const g = new Group();
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const trunk = mesh(new CylinderGeometry(0.13, 0.2, 2.2, 10), hp.bark, 0, 1.1, 0);
  trunk.rotation.z = 0.08;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand();
    const limb = mesh(new CylinderGeometry(0.05, 0.09, 1.3, 8), hp.bark, Math.cos(a) * 0.35, 2.55, Math.sin(a) * 0.35);
    limb.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
    g.add(limb);
  }
  for (let i = 0; i < 60; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 1.7;
    const clump = new Mesh(blossomGeo, rand() < 0.65 ? hp.blossom : hp.blossomDeep);
    clump.position.set(Math.cos(a) * r, 3.0 + rand() * 1.0 - r * 0.3, Math.sin(a) * r);
    clump.scale.setScalar(0.3 + rand() * 0.3);
    g.add(clump);
  }
  g.scale.setScalar(scale);
  return solid(g);
}

export function hedge(hp: HousePalette, length: number, seed: number): Group {
  const g = new Group();
  let s = seed;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  const count = Math.max(2, Math.round(length / 0.55));
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + (length / (count - 1)) * i;
    const ball = mesh(new SphereGeometry(0.38 + rand() * 0.12, 14, 10), hp.hedge, x, 0.3, (rand() - 0.5) * 0.1);
    ball.scale.y = 0.85;
    g.add(ball);
  }
  return solid(g);
}
