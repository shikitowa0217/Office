import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  type Scene,
  type WebGLRenderer,
} from "three";
import { createBot } from "./bots";
import { CORNER, WORLD, type OfficePlan, type Point } from "./layout";
import {
  barStool,
  bookshelf,
  coffeeTable,
  conferenceTable,
  counterRun,
  deskSet,
  floorLamp,
  fridge,
  kitchenIsland,
  officeChair,
  plant,
  pouf,
  serverRack,
  sideboard,
  sofa,
  solid,
  windowUnit,
  type Palette,
} from "./props";
import { floorTextures } from "./textures";

const WALL_H = 2.2;

export interface DeskMonitor {
  stand: Point;
  screen: MeshStandardMaterial;
}

export function buildFloor(scene: Scene, renderer: WebGLRenderer, plan: OfficePlan) {
  const slab = new Mesh(
    new BoxGeometry(WORLD.width + 0.5, 0.4, WORLD.depth + 0.5),
    new MeshStandardMaterial({ color: 0x3b3935, roughness: 0.9 }),
  );
  slab.position.y = -0.205;
  slab.receiveShadow = true;
  // Unlit, same colour as the page background, so the floor plate floats with no visible edge.
  const ground = new Mesh(new PlaneGeometry(90, 90), new MeshBasicMaterial({ color: 0x141311 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.42;
  const { map, roughness } = floorTextures(renderer, plan);
  const floor = new Mesh(
    new PlaneGeometry(WORLD.width, WORLD.depth),
    new MeshStandardMaterial({ map, roughnessMap: roughness, roughness: 1, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(ground, slab, floor);
}

/** Plaster wall with a dark cut cap on top and baseboards on both faces. */
function wall(scene: Scene, pal: Palette, x: number, z: number, w: number, d: number) {
  const g = new Group();
  g.position.set(x, 0, z);
  g.add(new Mesh(new BoxGeometry(w, WALL_H, d), pal.plaster));
  g.children[0]!.position.y = WALL_H / 2;
  const cap = new Mesh(new BoxGeometry(w + 0.002, 0.02, d + 0.002), pal.wallCap);
  cap.position.y = WALL_H + 0.01;
  const base = new Mesh(new BoxGeometry(w + 0.02, 0.09, d + 0.025), pal.baseboard);
  base.position.y = 0.045;
  g.add(cap, base);
  scene.add(solid(g));
}

function glassPane(scene: Scene, pal: Palette, x: number, z: number, w: number, d: number) {
  const pane = new Mesh(new BoxGeometry(w, 2.1, d), pal.glass);
  pane.position.set(x, 1.1, z);
  pane.renderOrder = 2;
  scene.add(pane);
}

function framePost(scene: Scene, pal: Palette, x: number, z: number) {
  const post = new Mesh(new BoxGeometry(0.07, WALL_H, 0.07), pal.blackMetal);
  post.position.set(x, WALL_H / 2, z);
  scene.add(solid(post));
}

function beam(scene: Scene, pal: Palette, x: number, z: number, w: number, d: number) {
  const top = new Mesh(new BoxGeometry(w, 0.07, d), pal.blackMetal);
  top.position.set(x, WALL_H - 0.035, z);
  const bottom = new Mesh(new BoxGeometry(w, 0.05, d), pal.blackMetal);
  bottom.position.set(x, 0.025, z);
  scene.add(solid(top), solid(bottom));
}

function addWindow(scene: Scene, pal: Palette, x: number, z: number, width: number, rotation: number) {
  const win = windowUnit(pal, width);
  win.position.set(x, 0, z);
  win.rotation.y = rotation;
  scene.add(win);
}

export function buildShell(scene: Scene, pal: Palette) {
  const half = { w: WORLD.width / 2, d: WORLD.depth / 2 };
  wall(scene, pal, 0, half.d, WORLD.width + 0.14, 0.14);
  wall(scene, pal, half.w, 0, 0.14, WORLD.depth);
  wall(scene, pal, -half.w, 4, 0.14, 12);
  wall(scene, pal, 5.4, -half.d, 17.2, 0.14);
  wall(scene, pal, 3.35, -6, 0.12, 8);
  wall(scene, pal, 5.3, CORNER.z1, 3.9, 0.12);
  wall(scene, pal, 11.5, CORNER.z1, 5, 0.12);

  // Daylight windows on the outer walls, away from screens and furniture.
  const inset = 0.075;
  addWindow(scene, pal, half.w - inset, -5.7, 5.2, -Math.PI / 2);
  addWindow(scene, pal, half.w - inset, 1.3, 5.0, -Math.PI / 2);
  addWindow(scene, pal, half.w - inset, 6.6, 2.8, -Math.PI / 2);
  addWindow(scene, pal, -half.w + inset, 1.5, 5.2, Math.PI / 2);
  addWindow(scene, pal, -half.w + inset, 7.3, 2.8, Math.PI / 2);
  addWindow(scene, pal, 0.1, -half.d + inset, 5.2, 0);

  // Glass corner office: curtain wall outside, glazed partitions inside.
  glassPane(scene, pal, CORNER.x0, -6, 0.03, 8);
  glassPane(scene, pal, -8.58, CORNER.z0, 10.85, 0.03);
  glassPane(scene, pal, -8.58, CORNER.z1, 10.85, 0.03);
  glassPane(scene, pal, CORNER.x1, -8.1, 0.03, 3.8);
  glassPane(scene, pal, CORNER.x1, -3.3, 0.03, 2.6);
  for (const [x, z] of [
    [CORNER.x0, CORNER.z0],
    [CORNER.x0, CORNER.z1],
    [CORNER.x1, CORNER.z0],
    [CORNER.x1, CORNER.z1],
    [CORNER.x1, -6.2],
    [CORNER.x1, -4.5],
    [CORNER.x0, -6],
    [-8.58, CORNER.z0],
    [-8.58, CORNER.z1],
  ] as const) {
    framePost(scene, pal, x, z);
  }
  beam(scene, pal, -8.58, CORNER.z0, 10.9, 0.06);
  beam(scene, pal, -8.58, CORNER.z1, 10.9, 0.06);
  beam(scene, pal, CORNER.x0, -6, 0.06, 8);
  beam(scene, pal, CORNER.x1, -8.1, 0.06, 3.8);
  beam(scene, pal, CORNER.x1, -3.3, 0.06, 2.6);
  // Frosted privacy band across the glass, at eye height.
  const band = new MeshStandardMaterial({ color: 0xe8ecec, roughness: 0.6, transparent: true, opacity: 0.22, depthWrite: false });
  for (const [x, z, w, d] of [
    [-8.58, CORNER.z1, 10.85, 0.035],
    [CORNER.x1, -8.1, 0.035, 3.8],
    [CORNER.x1, -3.3, 0.035, 2.6],
  ] as const) {
    const strip = new Mesh(new BoxGeometry(w, 0.1, d), band);
    strip.position.set(x, 1.2, z);
    scene.add(strip);
  }
}

/** Desks for every zone. Returns their monitors so the scene can light the ones in use. */
export function buildDesks(scene: Scene, plan: OfficePlan, pal: Palette): DeskMonitor[] {
  const monitors: DeskMonitor[] = [];
  const upholstery = [pal.fabricBlue, pal.fabricGrey, pal.fabricSage, pal.fabricRust];
  [...plan.zones, ...plan.spares].forEach((zone, index) => {
    const corner = zone.kind === "corner";
    const set = deskSet(pal, zone.kind);
    set.group.position.set(zone.desk.x, 0, zone.desk.z);
    scene.add(set.group);
    // The chair is pushed aside: bots stand to work, and visitors come from the right.
    const chair = officeChair(pal, corner ? pal.leather : upholstery[index % upholstery.length]!, corner);
    chair.position.set(zone.desk.x - (corner ? 0.85 : 0.62), 0, zone.desk.z + (corner ? 0.95 : 0.82));
    chair.rotation.y = Math.PI + 0.55;
    scene.add(chair);
    monitors.push({ stand: zone.stand, screen: set.screen });
  });
  return monitors;
}

export function buildDecor(scene: Scene, plan: OfficePlan, pal: Palette) {
  const place = (obj: Group, x: number, z: number, rotation = 0) => {
    obj.position.set(x, obj.position.y, z);
    obj.rotation.y = rotation;
    scene.add(obj);
    return obj;
  };

  // Greenery.
  place(plant(pal, 1.1, 101, true), -12.85, -8.85);
  place(plant(pal, 1.1, 202, true), 13.15, -8.9);
  place(plant(pal, 1.15, 303, true), -13.15, 9.15);
  place(plant(pal, 0.9, 404), 12.7, 9.05);
  place(plant(pal, 0.95, 505, true), 0.15, 3.55);
  place(plant(pal, 1.0, 606, true), 13.35, 4.1);
  place(plant(pal, 0.85, 707), -3.75, -9.4);

  // Glass office: credenza, bookshelf.
  place(sideboard(pal, 2.4, 0.68, 0.45), -8.6, -9.62);
  place(bookshelf(pal, 1.8, 1.95, 17), -13.72, -5.9, Math.PI / 2);

  // Lounge: floor cushions where bots sit, a sofa, a coffee table.
  const cushionMats = [pal.fabricBlue, pal.fabricRust, pal.fabricSage, pal.fabricGrey];
  plan.seats.forEach((seat, index) => {
    place(pouf(cushionMats[index % cushionMats.length]!), seat.x, seat.z);
  });
  place(sofa(pal, pal.fabricGrey, 2.3), -13.42, 7.25, Math.PI / 2);
  place(coffeeTable(pal), -6.95, 7.95);

  // Shoji screen divider.
  const shoji = new Group();
  shoji.position.set(-0.15, 0, 6.35);
  const paperMat = new MeshStandardMaterial({ color: 0xe9e1cf, roughness: 0.95, emissive: 0x2a2418, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 3; i++) {
    const panel = new Group();
    panel.position.x = (i - 1) * 0.52;
    panel.rotation.y = (i % 2 ? -1 : 1) * 0.18;
    const paper = new Mesh(new PlaneGeometry(0.46, 1.1), paperMat);
    paper.position.y = 0.66;
    panel.add(paper);
    for (const sx of [-1, 1]) {
      const stile = new Mesh(new BoxGeometry(0.03, 1.2, 0.03), pal.walnut);
      stile.position.set(sx * 0.24, 0.62, 0);
      panel.add(stile);
    }
    for (let r = 0; r < 4; r++) {
      const rail = new Mesh(new BoxGeometry(0.48, 0.018, 0.02), pal.walnut);
      rail.position.y = 0.12 + r * 0.36;
      panel.add(rail);
    }
    const mullion = new Mesh(new BoxGeometry(0.014, 1.1, 0.018), pal.walnut);
    mullion.position.y = 0.66;
    panel.add(mullion);
    shoji.add(panel);
  }
  scene.add(solid(shoji));

  // Banner.
  const banner = new Group();
  banner.position.set(-13.35, 0, 5.55);
  const pole = new Mesh(new CylinderGeometry(0.02, 0.02, 1.9, 10), pal.blackMetal);
  pole.position.y = 0.95;
  const baseDisc = new Mesh(new CylinderGeometry(0.16, 0.18, 0.03, 20), pal.blackMetal);
  baseDisc.position.y = 0.015;
  const flag = new Mesh(new PlaneGeometry(0.42, 1.35), new MeshStandardMaterial({ color: 0x243044, roughness: 0.9, side: 2 }));
  flag.position.set(0.24, 1.15, 0);
  flag.rotation.y = Math.PI / 2;
  const emblem = new Mesh(new CylinderGeometry(0.09, 0.09, 0.005, 20), pal.paper);
  emblem.position.set(0.24, 1.38, 0);
  emblem.rotation.z = Math.PI / 2;
  banner.add(pole, baseDisc, flag, emblem);
  scene.add(solid(banner));

  // Kitchen.
  place(kitchenIsland(pal, 3.2, 0.8), 7.2, 8.35);
  for (const x of [6.35, 7.2, 8.05]) place(barStool(pal), x, 7.55);
  place(counterRun(pal, 2.2), 10.3, 9.6, Math.PI);
  place(fridge(pal), 11.85, 9.55, Math.PI);

  // Floor lamps with warm light.
  for (const [x, z] of [
    [-6.4, 7.4],
    [5.6, 6.4],
  ] as const) {
    place(floorLamp(pal), x, z);
    const bulb = new PointLight(0xffc98a, 2.4, 5.5, 2);
    bulb.position.set(x, 1.55, z);
    scene.add(bulb);
  }

  // Research room: meeting table, sideboard with figurines.
  place(conferenceTable(pal, 3.6, 1.2), 9.1, -6.1);
  for (const x of [8.0, 9.1, 10.2]) {
    place(officeChair(pal, pal.fabricGrey), x, -6.98, 0);
    place(officeChair(pal, pal.fabricGrey), x, -5.22, Math.PI);
  }
  place(sideboard(pal, 1.4, 1.05, 0.38), 4.35, -8.55);
  for (let i = 0; i < 3; i++) {
    const figure = createBot(["#5c5348", "#3e4a55", "#5a3e48"][i]!, "none").group;
    figure.scale.setScalar(0.32);
    figure.position.set(3.95 + i * 0.38, 1.045, -8.55);
    figure.rotation.y = 0.4;
    scene.add(figure);
  }
}

/** Server racks in the kitchen corner. Returns their LEDs for blinking. */
export function buildRacks(scene: Scene, pal: Palette): Mesh[] {
  const leds: Mesh[] = [];
  const ledGeo = new BoxGeometry(0.05, 0.03, 0.01);
  for (const z of [7.15, 8.55]) {
    const rack = serverRack(pal);
    rack.position.set(4.15, 0, z - 0.06);
    scene.add(rack);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const led = new Mesh(ledGeo, new MeshBasicMaterial({ color: 0x1a3326 }));
        led.position.set(3.85 + col * 0.15, 0.32 + row * 0.22, z + 0.25);
        scene.add(led);
        leds.push(led);
      }
    }
  }
  return leds;
}
