import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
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

export function mesh(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function rbox(w: number, h: number, d: number, r = 0.03): RoundedBoxGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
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
/* Storage                                                             */
/* ------------------------------------------------------------------ */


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
