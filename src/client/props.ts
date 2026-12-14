import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Texture,
  type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { fabricTexture, monitorTexture, woodTexture } from "./textures";

export interface Palette {
  oak: MeshStandardMaterial;
  walnut: MeshStandardMaterial;
  plaster: MeshStandardMaterial;
  wallCap: MeshStandardMaterial;
  baseboard: MeshStandardMaterial;
  steel: MeshStandardMaterial;
  blackMetal: MeshStandardMaterial;
  chrome: MeshStandardMaterial;
  plasticDark: MeshStandardMaterial;
  plasticLight: MeshStandardMaterial;
  fabricGrey: MeshStandardMaterial;
  fabricBlue: MeshStandardMaterial;
  fabricRust: MeshStandardMaterial;
  fabricSage: MeshStandardMaterial;
  leather: MeshStandardMaterial;
  stone: MeshStandardMaterial;
  ceramic: MeshStandardMaterial;
  soil: MeshStandardMaterial;
  leaf: MeshStandardMaterial;
  leafDark: MeshStandardMaterial;
  paper: MeshStandardMaterial;
  ink: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  screenOff: MeshStandardMaterial;
  monitorMap: Texture;
  lampShade: MeshStandardMaterial;
  daylight: MeshBasicMaterial;
  books: MeshStandardMaterial[];
}

export function createPalette(renderer: WebGLRenderer): Palette {
  const std = (color: number, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
    Object.assign(new MeshStandardMaterial({ color, roughness, metalness }), extra);
  const oakTex = woodTexture(renderer, "#b38b62", 0xa11);
  const walnutTex = woodTexture(renderer, "#6a4a33", 0xb22);
  return {
    oak: std(0xffffff, 0.55, 0, { map: oakTex }),
    walnut: std(0xffffff, 0.45, 0, { map: walnutTex }),
    plaster: std(0xc9c3b8, 0.92),
    wallCap: std(0x34312d, 0.85),
    baseboard: std(0x4a4640, 0.6),
    steel: std(0x9a9c9e, 0.38, 0.85),
    blackMetal: std(0x2a2a2c, 0.45, 0.7),
    chrome: std(0xd8dadc, 0.18, 1),
    plasticDark: std(0x1f2022, 0.55),
    plasticLight: std(0xe2dfd8, 0.5),
    fabricGrey: std(0xffffff, 0.95, 0, { map: fabricTexture(renderer, "#5d5f63", 3) }),
    fabricBlue: std(0xffffff, 0.95, 0, { map: fabricTexture(renderer, "#3f4b5e", 5) }),
    fabricRust: std(0xffffff, 0.95, 0, { map: fabricTexture(renderer, "#80523f", 7) }),
    fabricSage: std(0xffffff, 0.95, 0, { map: fabricTexture(renderer, "#68745f", 9) }),
    leather: std(0x2d2622, 0.5),
    stone: std(0xd6d2ca, 0.25),
    ceramic: std(0xd9d4cb, 0.35),
    soil: std(0x2b2119, 1),
    leaf: std(0x3f6b43, 0.7, 0, { side: DoubleSide }),
    leafDark: std(0x2f5236, 0.7, 0, { side: DoubleSide }),
    paper: std(0xe6e0d2, 0.9),
    ink: std(0x243044, 0.85),
    glass: std(0xcbd8dc, 0.05, 0, { transparent: true, opacity: 0.18, depthWrite: false }),
    screenOff: std(0x0c0e10, 0.2, 0.1),
    monitorMap: monitorTexture(renderer),
    lampShade: std(0xf2e6cf, 0.8, 0, { emissive: new Color(0xffd9a0), emissiveIntensity: 0.9 }),
    daylight: new MeshBasicMaterial({ color: 0xd4e0e6 }),
    books: [0x6b3f33, 0x2f4458, 0x8b7a55, 0x3e5a45, 0x5a3e48, 0xb5ab95].map((c) => std(c, 0.8)),
  };
}

/** Everything solid casts and receives shadows. */
export function solid<T extends Object3D>(root: T): T {
  root.traverse((node) => {
    if ((node as Mesh).isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return root;
}

function mesh(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function rbox(w: number, h: number, d: number, r = 0.03): RoundedBoxGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
}

/* ------------------------------------------------------------------ */
/* Workstations                                                        */
/* ------------------------------------------------------------------ */

export interface DeskSet {
  group: Group;
  /** Per-desk screen material, so a monitor lights up only while its owner works. */
  screen: MeshStandardMaterial;
}

/**
 * A desk facing +z (the person stands on the +z side). Corner desks are a wider
 * walnut executive desk; floor desks are oak benches with a fabric privacy panel.
 */
export function deskSet(pal: Palette, kind: "corner" | "floor"): DeskSet {
  const group = new Group();
  const corner = kind === "corner";
  const w = corner ? 2.0 : 1.45;
  const d = corner ? 0.9 : 0.72;
  const topMat = corner ? pal.walnut : pal.oak;
  group.add(mesh(rbox(w, 0.045, d, 0.012), topMat, 0, 0.74, 0));

  if (corner) {
    // Solid modesty panel and pedestal drawers.
    group.add(mesh(new BoxGeometry(0.05, 0.72, d - 0.06), pal.walnut, -w / 2 + 0.05, 0.36, 0));
    const ped = mesh(new BoxGeometry(0.46, 0.72, d - 0.08), pal.walnut, w / 2 - 0.26, 0.36, 0);
    group.add(ped);
    for (let i = 0; i < 3; i++) {
      group.add(mesh(new BoxGeometry(0.2, 0.015, 0.015), pal.chrome, w / 2 - 0.26, 0.2 + i * 0.2, d / 2 - 0.035));
    }
    group.add(mesh(new BoxGeometry(w - 0.6, 0.5, 0.03), pal.walnut, -0.2, 0.47, -d / 2 + 0.06));
  } else {
    // Black steel sled legs.
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.08);
      group.add(mesh(new BoxGeometry(0.04, 0.7, 0.04), pal.blackMetal, x, 0.37, -d / 2 + 0.08));
      group.add(mesh(new BoxGeometry(0.04, 0.7, 0.04), pal.blackMetal, x, 0.37, d / 2 - 0.08));
      group.add(mesh(new BoxGeometry(0.05, 0.03, d - 0.08), pal.blackMetal, x, 0.015, 0));
      group.add(mesh(new BoxGeometry(0.04, 0.04, d - 0.12), pal.blackMetal, x, 0.7, 0));
    }
    group.add(mesh(new BoxGeometry(w - 0.2, 0.06, 0.03), pal.blackMetal, 0, 0.66, -d / 2 + 0.08));
    // Acoustic privacy panel on the back edge.
    group.add(mesh(rbox(w, 0.42, 0.035, 0.012), pal.fabricGrey, 0, 0.98, -d / 2 + 0.02));
  }

  // Monitor on an arm stand.
  const screen = new MeshStandardMaterial({
    color: 0x0c0e10,
    roughness: 0.25,
    metalness: 0.1,
    emissive: new Color(0xffffff),
    emissiveMap: pal.monitorMap,
    emissiveIntensity: 0.0,
  });
  const mw = corner ? 0.78 : 0.6;
  const mh = corner ? 0.36 : 0.34;
  const mz = -d / 2 + (corner ? 0.24 : 0.2);
  group.add(mesh(new BoxGeometry(0.2, 0.012, 0.15), pal.plasticDark, 0, 0.77, mz));
  group.add(mesh(new BoxGeometry(0.035, 0.24, 0.025), pal.plasticDark, 0, 0.89, mz - 0.02));
  const bezel = mesh(rbox(mw, mh, 0.025, 0.006), pal.plasticDark, 0, 1.06, mz + 0.005);
  bezel.rotation.x = -0.06;
  const panel = mesh(new PlaneGeometry(mw - 0.03, mh - 0.03), screen, 0, 0, 0.0135);
  bezel.add(panel);
  group.add(bezel);

  // Keyboard, mouse, notebook.
  group.add(mesh(rbox(0.42, 0.018, 0.13, 0.006), pal.plasticLight, -0.05, 0.772, mz + 0.34));
  group.add(mesh(rbox(0.06, 0.02, 0.1, 0.01), pal.plasticLight, 0.26, 0.772, mz + 0.35));
  group.add(mesh(new BoxGeometry(0.21, 0.018, 0.29), pal.ink, w / 2 - (corner ? 0.35 : 0.22), 0.772, 0.05));
  group.add(mesh(new BoxGeometry(0.19, 0.004, 0.27), pal.paper, w / 2 - (corner ? 0.35 : 0.22), 0.782, 0.05));

  if (corner) {
    // Desk lamp and a framed photo.
    group.add(mesh(new CylinderGeometry(0.07, 0.08, 0.02, 16), pal.blackMetal, -0.78, 0.772, -0.25));
    group.add(mesh(new CylinderGeometry(0.008, 0.008, 0.38, 6), pal.blackMetal, -0.78, 0.96, -0.25));
    const shade = mesh(new CylinderGeometry(0.04, 0.09, 0.1, 16, 1, true), pal.blackMetal, -0.72, 1.15, -0.22);
    shade.rotation.z = -0.5;
    group.add(shade);
    const frame = mesh(new BoxGeometry(0.16, 0.12, 0.015), pal.blackMetal, 0.52, 0.83, -0.3);
    frame.rotation.x = -0.25;
    group.add(frame);
  }

  return { group: solid(group), screen };
}

/** Five-star task chair. Faces +z by default (the seat back is on -z). */
export function officeChair(pal: Palette, upholstery: Material, executive = false): Group {
  const chair = new Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = mesh(new BoxGeometry(0.04, 0.03, 0.3), pal.blackMetal, Math.sin(a) * 0.15, 0.07, Math.cos(a) * 0.15);
    spoke.rotation.y = a;
    chair.add(spoke);
    chair.add(mesh(new SphereGeometry(0.025, 8, 6), pal.plasticDark, Math.sin(a) * 0.29, 0.025, Math.cos(a) * 0.29));
  }
  chair.add(mesh(new CylinderGeometry(0.025, 0.03, 0.34, 10), pal.chrome, 0, 0.26, 0));
  chair.add(mesh(rbox(0.5, 0.08, 0.48, 0.035), upholstery, 0, 0.46, 0.02));
  const backH = executive ? 0.68 : 0.5;
  const back = mesh(rbox(0.46, backH, 0.07, 0.035), upholstery, 0, 0.56 + backH / 2, -0.24);
  back.rotation.x = -0.1;
  chair.add(back);
  for (const sx of [-1, 1]) {
    chair.add(mesh(new BoxGeometry(0.03, 0.2, 0.03), pal.blackMetal, sx * 0.25, 0.58, -0.02));
    chair.add(mesh(rbox(0.06, 0.025, 0.26, 0.01), pal.plasticDark, sx * 0.25, 0.69, 0.0));
  }
  return solid(chair);
}

/* ------------------------------------------------------------------ */
/* Greenery                                                            */
/* ------------------------------------------------------------------ */

const leafGeo = (() => {
  const geo = new SphereGeometry(1, 8, 6);
  geo.scale(0.045, 0.012, 0.16);
  geo.translate(0, 0, 0.15);
  return geo;
})();

/** Ceramic planter with a fan of individual leaves on stems. */
export function plant(pal: Palette, scale: number, seed: number, tall = false): Group {
  const g = new Group();
  const potH = tall ? 0.42 : 0.3;
  g.add(mesh(new CylinderGeometry(0.17, 0.13, potH, 20), pal.ceramic, 0, potH / 2, 0));
  g.add(mesh(new CylinderGeometry(0.155, 0.155, 0.02, 20), pal.soil, 0, potH - 0.02, 0));
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const count = tall ? 34 : 22;
  for (let i = 0; i < count; i++) {
    const h = potH + 0.05 + rand() * (tall ? 0.95 : 0.4);
    const yaw = rand() * Math.PI * 2;
    const tilt = 0.4 + rand() * 0.9;
    const holder = new Group();
    holder.position.set(Math.sin(yaw) * 0.04, h, Math.cos(yaw) * 0.04);
    holder.rotation.set(0, yaw, 0);
    const leaf = new Mesh(leafGeo, rand() < 0.5 ? pal.leaf : pal.leafDark);
    leaf.rotation.x = tilt - Math.PI / 2 + 0.6;
    leaf.scale.setScalar(tall ? 1.3 : 1);
    holder.add(leaf);
    g.add(holder);
    const stem = mesh(new CylinderGeometry(0.004, 0.006, h - potH + 0.02, 4), pal.leafDark, holder.position.x / 2, potH + (h - potH) / 2, holder.position.z / 2);
    g.add(stem);
  }
  g.scale.setScalar(scale);
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Lounge                                                              */
/* ------------------------------------------------------------------ */

/** Floor cushion (zabuton-style pouf) that lounge bots sit on. */
export function pouf(mat: Material): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.36, 0.38, 0.12, 28), mat, 0, 0.07, 0));
  const top = mesh(new SphereGeometry(0.36, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat, 0, 0.13, 0);
  top.scale.y = 0.12;
  g.add(top);
  return solid(g);
}

export function coffeeTable(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.55, 0.55, 0.04, 40), pal.walnut, 0, 0.36, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = mesh(new CylinderGeometry(0.018, 0.012, 0.36, 8), pal.blackMetal, Math.sin(a) * 0.36, 0.18, Math.cos(a) * 0.36);
    leg.rotation.set(Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12);
    g.add(leg);
  }
  g.add(mesh(new CylinderGeometry(0.05, 0.04, 0.09, 14), pal.ceramic, 0.12, 0.425, 0.08));
  g.add(mesh(new BoxGeometry(0.24, 0.03, 0.3), pal.books[1]!, -0.16, 0.395, -0.05));
  return solid(g);
}

/** Sofa facing +z, `length` metres wide. */
export function sofa(pal: Palette, mat: Material, length: number): Group {
  const g = new Group();
  g.add(mesh(rbox(length, 0.22, 0.86, 0.05), mat, 0, 0.2, 0));
  const seats = Math.max(2, Math.round(length / 0.75));
  const cw = (length - 0.32) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -length / 2 + 0.16 + cw * (i + 0.5);
    g.add(mesh(rbox(cw - 0.02, 0.14, 0.62, 0.06), mat, x, 0.38, 0.08));
    const back = mesh(rbox(cw - 0.02, 0.42, 0.18, 0.07), mat, x, 0.6, -0.31);
    back.rotation.x = -0.12;
    g.add(back);
  }
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.16, 0.5, 0.86, 0.06), mat, sx * (length / 2 - 0.08), 0.4, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(mesh(new CylinderGeometry(0.02, 0.015, 0.09, 8), pal.walnut, sx * (length / 2 - 0.1), 0.045, sz * 0.34));
  }
  return solid(g);
}

/** Floor lamp with a glowing fabric shade. */
export function floorLamp(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.16, 0.18, 0.025, 24), pal.blackMetal, 0, 0.012, 0));
  g.add(mesh(new CylinderGeometry(0.012, 0.012, 1.5, 8), pal.blackMetal, 0, 0.76, 0));
  const shade = mesh(new CylinderGeometry(0.16, 0.22, 0.3, 24, 1, true), pal.lampShade, 0, 1.58, 0);
  g.add(shade);
  solid(g);
  shade.castShadow = false;
  return g;
}

/* ------------------------------------------------------------------ */
/* Research room                                                       */
/* ------------------------------------------------------------------ */

export function conferenceTable(pal: Palette, length: number, depth: number): Group {
  const g = new Group();
  g.add(mesh(rbox(length, 0.05, depth, 0.02), pal.oak, 0, 0.74, 0));
  for (const sx of [-1, 1]) {
    g.add(mesh(new BoxGeometry(0.08, 0.7, depth * 0.55), pal.blackMetal, sx * (length / 2 - 0.45), 0.36, 0));
    g.add(mesh(new BoxGeometry(0.12, 0.03, depth * 0.8), pal.blackMetal, sx * (length / 2 - 0.45), 0.015, 0));
  }
  g.add(mesh(new BoxGeometry(0.3, 0.02, 0.12), pal.plasticDark, 0, 0.775, 0));
  return solid(g);
}

/** Low sideboard facing +z, `h` metres tall. */
export function sideboard(pal: Palette, w: number, h: number, d: number): Group {
  const g = new Group();
  g.add(mesh(rbox(w, h - 0.08, d, 0.01), pal.walnut, 0, 0.08 + (h - 0.08) / 2, 0));
  const doors = Math.max(2, Math.round(w / 0.45));
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    g.add(mesh(new BoxGeometry(w / doors - 0.012, h - 0.12, 0.01), pal.walnut, x, 0.08 + (h - 0.08) / 2, d / 2 + 0.004));
    g.add(mesh(new BoxGeometry(0.012, 0.12, 0.015), pal.blackMetal, x + (i % 2 ? -1 : 1) * (w / doors / 2 - 0.05), 0.08 + (h - 0.08) / 2, d / 2 + 0.015));
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(mesh(new BoxGeometry(0.03, 0.08, 0.03), pal.blackMetal, sx * (w / 2 - 0.06), 0.04, sz * (d / 2 - 0.05)));
  }
  return solid(g);
}

/** Open bookshelf facing +z. */
export function bookshelf(pal: Palette, w: number, h: number, seed: number): Group {
  const g = new Group();
  const d = 0.34;
  const shelves = 5;
  for (const sx of [-1, 1]) g.add(mesh(new BoxGeometry(0.03, h, d), pal.walnut, sx * (w / 2 - 0.015), h / 2, 0));
  g.add(mesh(new BoxGeometry(w, h, 0.015), pal.walnut, 0, h / 2, -d / 2 + 0.008));
  let s = seed;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i <= shelves; i++) {
    const y = 0.03 + (i * (h - 0.06)) / shelves;
    g.add(mesh(new BoxGeometry(w - 0.06, 0.025, d - 0.02), pal.walnut, 0, y, 0));
    if (i === shelves) break;
    let x = -w / 2 + 0.06;
    const room = (h - 0.06) / shelves - 0.05;
    while (x < w / 2 - 0.12) {
      const bw = 0.025 + rand() * 0.035;
      const bh = room * (0.65 + rand() * 0.3);
      if (rand() < 0.12) {
        x += 0.08;
        continue;
      }
      const book = mesh(new BoxGeometry(bw, bh, d * 0.72), pal.books[Math.floor(rand() * pal.books.length)]!, x + bw / 2, y + 0.012 + bh / 2, 0.01);
      g.add(book);
      x += bw + 0.004;
    }
  }
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Kitchen                                                             */
/* ------------------------------------------------------------------ */

/** Kitchen island: cabinets, stone top, sink, coffee machine, kettle. Long side on x. */
export function kitchenIsland(pal: Palette, w: number, d: number): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(w - 0.06, 0.08, d - 0.08), pal.blackMetal, 0, 0.04, 0));
  g.add(mesh(new BoxGeometry(w - 0.02, 0.8, d - 0.04), pal.plasticLight, 0, 0.48, 0));
  g.add(mesh(rbox(w + 0.08, 0.04, d + 0.06, 0.01), pal.stone, 0, 0.9, 0));
  const doors = Math.round(w / 0.6);
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    for (const sz of [-1, 1]) {
      g.add(mesh(new BoxGeometry(w / doors - 0.015, 0.74, 0.012), pal.plasticLight, x, 0.48, sz * (d / 2 - 0.01)));
      g.add(mesh(new BoxGeometry(0.22, 0.015, 0.02), pal.steel, x, 0.8, sz * (d / 2 + 0.005)));
    }
  }
  // Sink.
  g.add(mesh(new BoxGeometry(0.5, 0.012, 0.36), pal.steel, 0.55, 0.923, 0));
  g.add(mesh(new CylinderGeometry(0.012, 0.012, 0.3, 8), pal.chrome, 0.55, 1.07, -0.2));
  const spout = mesh(new CylinderGeometry(0.01, 0.01, 0.16, 8), pal.chrome, 0.55, 1.21, -0.13);
  spout.rotation.x = Math.PI / 2;
  g.add(spout);
  // Coffee machine.
  g.add(mesh(rbox(0.26, 0.36, 0.34, 0.03), pal.plasticDark, -0.9, 1.1, -0.05));
  g.add(mesh(new BoxGeometry(0.16, 0.02, 0.12), pal.steel, -0.9, 0.93, 0.08));
  g.add(mesh(new CylinderGeometry(0.035, 0.03, 0.08, 12), pal.ceramic, -0.9, 0.98, 0.08));
  // Kettle.
  g.add(mesh(new CylinderGeometry(0.08, 0.1, 0.22, 16), pal.steel, -0.35, 1.03, 0.05));
  g.add(mesh(new CylinderGeometry(0.03, 0.03, 0.02, 10), pal.plasticDark, -0.35, 1.15, 0.05));
  // Fruit bowl.
  const bowl = mesh(new SphereGeometry(0.14, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pal.ceramic, 0.05, 1.04, 0.05);
  g.add(bowl);
  const fruitMat = new MeshStandardMaterial({ color: 0xb5603a, roughness: 0.5 });
  for (let i = 0; i < 4; i++) g.add(mesh(new SphereGeometry(0.045, 12, 8), fruitMat, 0.05 + Math.sin(i * 1.7) * 0.06, 0.98, 0.05 + Math.cos(i * 1.7) * 0.06));
  return solid(g);
}

export function barStool(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.17, 0.2, 0.02, 20), pal.blackMetal, 0, 0.01, 0));
  g.add(mesh(new CylinderGeometry(0.02, 0.02, 0.62, 8), pal.chrome, 0, 0.32, 0));
  g.add(mesh(new CylinderGeometry(0.16, 0.16, 0.02, 20), pal.chrome, 0, 0.25, 0));
  g.add(mesh(new CylinderGeometry(0.19, 0.17, 0.07, 20), pal.leather, 0, 0.66, 0));
  return solid(g);
}

/** Fridge facing +z. */
export function fridge(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(rbox(0.72, 1.85, 0.7, 0.03), pal.steel, 0, 0.925, 0));
  g.add(mesh(new BoxGeometry(0.7, 0.006, 0.01), pal.blackMetal, 0, 1.25, 0.35));
  g.add(mesh(new BoxGeometry(0.025, 0.5, 0.03), pal.chrome, -0.3, 1.55, 0.37));
  g.add(mesh(new BoxGeometry(0.025, 0.4, 0.03), pal.chrome, -0.3, 0.95, 0.37));
  return solid(g);
}

/** Wall counter run (base cabinets + worktop) facing +z, with a microwave. */
export function counterRun(pal: Palette, w: number): Group {
  const g = new Group();
  const d = 0.6;
  g.add(mesh(new BoxGeometry(w, 0.84, d), pal.plasticLight, 0, 0.42, 0));
  g.add(mesh(new BoxGeometry(w + 0.02, 0.04, d + 0.03), pal.stone, 0, 0.86, 0.01));
  const doors = Math.round(w / 0.6);
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    g.add(mesh(new BoxGeometry(w / doors - 0.012, 0.74, 0.01), pal.plasticLight, x, 0.45, d / 2 + 0.003));
    g.add(mesh(new BoxGeometry(0.2, 0.015, 0.02), pal.steel, x, 0.76, d / 2 + 0.01));
  }
  g.add(mesh(rbox(0.5, 0.3, 0.38, 0.02), pal.plasticDark, w / 2 - 0.4, 1.03, -0.05));
  g.add(mesh(new PlaneGeometry(0.3, 0.2), pal.screenOff, w / 2 - 0.45, 1.03, 0.142));
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Tech                                                                */
/* ------------------------------------------------------------------ */

/** Server rack facing +z (LEDs are added by the caller). */
export function serverRack(pal: Palette): Group {
  const g = new Group();
  g.add(mesh(rbox(0.78, 1.7, 0.6, 0.015), pal.blackMetal, 0, 0.85, 0));
  for (let i = 0; i < 8; i++) {
    g.add(mesh(new BoxGeometry(0.66, 0.16, 0.01), pal.plasticDark, 0, 0.2 + i * 0.19, 0.301));
  }
  for (const sx of [-1, 1]) g.add(mesh(new BoxGeometry(0.02, 1.6, 0.02), pal.steel, sx * 0.36, 0.85, 0.31));
  return solid(g);
}

/* ------------------------------------------------------------------ */
/* Architecture                                                        */
/* ------------------------------------------------------------------ */

/**
 * Window set into a wall: glowing daylight pane, mullions and a sill.
 * Built in the xy-plane facing +z; rotate to the wall.
 */
export function windowUnit(pal: Palette, width: number, bottom = 0.85, top = 2.05): Group {
  const g = new Group();
  const h = top - bottom;
  const pane = new Mesh(new PlaneGeometry(width, h), pal.daylight);
  pane.position.set(0, bottom + h / 2, 0);
  g.add(pane);
  const bars = Math.max(1, Math.round(width / 1.2));
  for (let i = 0; i <= bars; i++) {
    const x = -width / 2 + (width / bars) * i;
    g.add(mesh(new BoxGeometry(0.05, h, 0.06), pal.blackMetal, x, bottom + h / 2, 0.02));
  }
  g.add(mesh(new BoxGeometry(width + 0.05, 0.05, 0.06), pal.blackMetal, 0, top, 0.02));
  g.add(mesh(new BoxGeometry(width + 0.05, 0.05, 0.06), pal.blackMetal, 0, bottom, 0.02));
  g.add(mesh(new BoxGeometry(width + 0.05, 0.04, 0.06), pal.blackMetal, 0, bottom + h * 0.72, 0.02));
  g.add(mesh(new BoxGeometry(width + 0.2, 0.035, 0.16), pal.stone, 0, bottom - 0.02, 0.07));
  return g;
}
