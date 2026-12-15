import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  type Material,
} from "three";
import { SEAT_H } from "./layout";
import type { GoalPose } from "./visual";

/** Bots are modelled at 1.3 m and drawn a little larger so they fit the house furniture. */
export const BOT_SCALE = 1.2;
const HIP_Y = 0.5;
const THIGH = 0.2;
const SHIN = 0.3;
const THIGH_HALF_THICKNESS = 0.065;

/** Root height offset for a seated bot, so its thighs rest on a seat of SEAT_H. */
export const SEATED_DROP = SEAT_H + THIGH_HALF_THICKNESS * BOT_SCALE - HIP_Y * BOT_SCALE;

const paper = new MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.9 });
const board = new MeshStandardMaterial({ color: 0x4a4038, roughness: 0.7 });
const clip = new MeshStandardMaterial({ color: 0x8a8680, roughness: 0.35, metalness: 0.8 });
const headsetMat = new MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5 });
const mugMat = new MeshStandardMaterial({ color: 0x6a5348, roughness: 0.4 });
const folderMat = new MeshStandardMaterial({ color: 0x6e6248, roughness: 0.8 });
const packetMat = new MeshStandardMaterial({ color: 0xb5a67c, roughness: 0.85 });
const eyeMat = new MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.4, emissive: 0x3a3630 });
const blushMat = new MeshStandardMaterial({ color: 0xd88f96, roughness: 0.8 });
const outlineMat = new LineBasicMaterial({ color: 0xb4b4b4 });

export interface Rig {
  group: Group;
  head: Group;
  legL: Group;
  legR: Group;
  kneeL: Group;
  kneeR: Group;
  armL: Group;
  armR: Group;
  accessory: Group;
  carry: Mesh;
  /** Per-bot offset so seated bots do not stretch in unison. */
  phase: number;
}

export function seatedPose(pose: GoalPose | "walk"): boolean {
  return pose === "lounge" || pose === "work" || pose === "sit";
}

export function poseHeight(pose: GoalPose | "walk"): number {
  return seatedPose(pose) ? SEATED_DROP : 0;
}

export function profileFill(hex: string): { color: Color; outline: boolean } {
  const color = new Color(hex);
  const lum = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  if (lum < 0.045) return { color: new Color("#2c2c2c"), outline: true };
  return { color, outline: lum < 0.16 };
}

function part(parent: Group, w: number, h: number, d: number, material: Material, x: number, y: number, z: number, outline: boolean): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (outline) {
    const lines = new LineSegments(new EdgesGeometry(mesh.geometry), outlineMat);
    lines.castShadow = false;
    lines.receiveShadow = false;
    mesh.add(lines);
  }
  parent.add(mesh);
  return mesh;
}

function leg(x: number, mat: Material, outline: boolean): { hip: Group; knee: Group } {
  const hip = new Group();
  hip.position.set(x, HIP_Y, 0);
  part(hip, 0.11, THIGH + 0.02, THIGH_HALF_THICKNESS * 2, mat, 0, -THIGH / 2, 0, outline);
  const knee = new Group();
  knee.position.y = -THIGH;
  part(knee, 0.105, SHIN - 0.03, 0.12, mat, 0, -(SHIN - 0.03) / 2, 0, outline);
  part(knee, 0.11, 0.05, 0.17, mat, 0, -SHIN + 0.025, 0.025, outline);
  hip.add(knee);
  return { hip, knee };
}

function hashPhase(seed: string): number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export function createBot(colorHex: string, accessory: string, seed = colorHex): Rig {
  const { color, outline } = profileFill(colorHex);
  const mat = new MeshStandardMaterial({ color, roughness: 0.82, metalness: 0 });
  const hairColor = color.clone();
  if (outline) hairColor.set("#3a3a3a");
  else hairColor.multiplyScalar(0.72);
  const hairMat = new MeshStandardMaterial({ color: hairColor, roughness: 0.9 });
  const group = new Group();

  part(group, 0.36, 0.42, 0.2, mat, 0, 0.72, 0, outline);

  // Head pivots at the neck so it can nod toward a screen.
  const head = new Group();
  head.position.set(0, 0.94, 0);
  part(head, 0.28, 0.26, 0.24, mat, 0, 0.14, 0, outline);
  part(head, 0.3, 0.1, 0.26, hairMat, 0, 0.3, 0, outline);
  part(head, 0.07, 0.18, 0.22, hairMat, -0.15, 0.14, 0.03, outline);
  part(head, 0.07, 0.18, 0.22, hairMat, 0.15, 0.14, 0.03, outline);
  part(head, 0.26, 0.05, 0.05, hairMat, 0, 0.235, 0.115, false);
  part(head, 0.045, 0.055, 0.01, eyeMat, -0.062, 0.15, 0.122, false);
  part(head, 0.045, 0.055, 0.01, eyeMat, 0.062, 0.15, 0.122, false);
  part(head, 0.04, 0.018, 0.008, blushMat, -0.085, 0.1, 0.121, false);
  part(head, 0.04, 0.018, 0.008, blushMat, 0.085, 0.1, 0.121, false);
  group.add(head);

  const l = leg(-0.1, mat, outline);
  const r = leg(0.1, mat, outline);

  const armL = new Group();
  armL.position.set(-0.25, 0.86, 0);
  const armR = new Group();
  armR.position.set(0.25, 0.86, 0);
  part(armL, 0.09, 0.4, 0.1, mat, 0, -0.18, 0, outline);
  part(armR, 0.09, 0.4, 0.1, mat, 0, -0.18, 0, outline);

  // Hand-held accessory: put away while the bot is seated.
  const held = new Group();
  if (accessory === "clipboard") {
    const pad = new Mesh(new BoxGeometry(0.2, 0.28, 0.02), board);
    pad.position.set(0.01, -0.34, 0.08);
    const sheet = new Mesh(new BoxGeometry(0.14, 0.18, 0.008), paper);
    sheet.position.set(0.01, -0.32, 0.095);
    const clasp = new Mesh(new BoxGeometry(0.08, 0.03, 0.018), clip);
    clasp.position.set(0.01, -0.2, 0.1);
    held.add(pad, sheet, clasp);
    armL.add(held);
  } else if (accessory === "mug") {
    const cup = new Mesh(new CylinderGeometry(0.05, 0.045, 0.1, 8), mugMat);
    cup.position.set(0, -0.34, 0.07);
    const handle = new Mesh(new TorusGeometry(0.034, 0.012, 4, 8, Math.PI), mugMat);
    handle.position.set(0.06, -0.34, 0.07);
    handle.rotation.y = Math.PI / 2;
    held.add(cup, handle);
    armR.add(held);
  } else if (accessory === "folder") {
    const folder = new Mesh(new BoxGeometry(0.16, 0.22, 0.028), folderMat);
    folder.position.set(0, -0.32, 0.07);
    held.add(folder);
    armR.add(held);
  } else if (accessory === "headset") {
    const band = new Mesh(new TorusGeometry(0.15, 0.016, 6, 12, Math.PI), headsetMat);
    band.rotation.z = Math.PI;
    band.rotation.y = Math.PI / 2;
    band.position.set(0, 0.24, 0);
    const earL = new Mesh(new BoxGeometry(0.05, 0.09, 0.07), headsetMat);
    earL.position.set(-0.16, 0.14, 0);
    const earR = earL.clone();
    earR.position.x = 0.16;
    // Headsets stay on, so they hang off the head rather than the held group.
    head.add(band, earL, earR);
  }

  const carry = new Mesh(new BoxGeometry(0.16, 0.1, 0.035), packetMat);
  carry.position.set(0.16, 0.78, 0.14);
  carry.visible = false;

  group.add(l.hip, r.hip, armL, armR, carry);
  group.scale.setScalar(BOT_SCALE);
  group.traverse((node) => {
    if ((node as Mesh).isMesh) node.castShadow = true;
  });
  return {
    group,
    head,
    legL: l.hip,
    legR: r.hip,
    kneeL: l.knee,
    kneeR: r.knee,
    armL,
    armR,
    accessory: held,
    carry,
    phase: hashPhase(seed),
  };
}

function seatLegs(rig: Rig, hip: number, knee: number) {
  rig.legL.rotation.set(hip, 0, -0.03);
  rig.legR.rotation.set(hip, 0, 0.03);
  rig.kneeL.rotation.x = knee;
  rig.kneeR.rotation.x = knee;
}

/** Hands on the keyboard: the arm angle that lands a hand on a laptop at desk height. */
const TYPING = -1.08;
const WORK_CYCLE = 22;

/** What a working bot is doing right now: mostly typing, sometimes thinking, now and then a stretch. */
export function workActivity(time: number, phase: number): "type" | "think" | "stretch" {
  const t = (time + phase * WORK_CYCLE) % WORK_CYCLE;
  if (t < 14) return "type";
  if (t < 17.5) return "think";
  if (t < 20) return "stretch";
  return "type";
}

export function applyPose(rig: Rig, pose: GoalPose | "walk", time: number, reduceMotion: boolean): void {
  const seated = seatedPose(pose);
  rig.accessory.visible = !seated;
  rig.head.rotation.set(0, 0, 0);

  if (pose === "lounge") {
    seatLegs(rig, -1.45, 1.3);
    rig.armL.rotation.set(-0.55, 0, 0.12);
    rig.armR.rotation.set(-0.55, 0, -0.12);
    rig.head.rotation.z = 0.08;
    return;
  }
  if (pose === "sit") {
    seatLegs(rig, -1.5, 1.45);
    rig.armL.rotation.set(-0.95, 0, 0.1);
    rig.armR.rotation.set(-0.95, 0, -0.1);
    rig.head.rotation.x = 0.05;
    return;
  }
  if (pose === "work") {
    seatLegs(rig, -1.5, 1.45);
    const activity = reduceMotion ? "type" : workActivity(time, rig.phase);
    if (activity === "type") {
      const tapL = reduceMotion ? 0 : Math.sin(time * 11) * 0.05;
      const tapR = reduceMotion ? 0 : Math.sin(time * 11 + 1.9) * 0.05;
      rig.armL.rotation.set(TYPING + tapL, 0, 0.1);
      rig.armR.rotation.set(TYPING + tapR, 0, -0.1);
      rig.head.rotation.x = 0.16 + (reduceMotion ? 0 : Math.sin(time * 1.3) * 0.03);
    } else if (activity === "think") {
      rig.armL.rotation.set(TYPING, 0, 0.1);
      rig.armR.rotation.set(-2.35, 0, -0.3);
      rig.head.rotation.set(-0.05, 0.12, 0.1);
    } else {
      const reach = Math.sin(((time + rig.phase * WORK_CYCLE) % WORK_CYCLE - 17.5) / 2.5 * Math.PI);
      rig.armL.rotation.set(-2.9 * Math.max(0.6, reach), 0, -0.25);
      rig.armR.rotation.set(-2.9 * Math.max(0.6, reach), 0, 0.25);
      rig.head.rotation.x = -0.18;
    }
    return;
  }
  if (pose === "walk") {
    const swing = reduceMotion ? 0.2 : Math.sin(time * 7.2) * 0.42;
    rig.legL.rotation.set(swing, 0, 0);
    rig.legR.rotation.set(-swing, 0, 0);
    rig.kneeL.rotation.x = Math.max(0, -swing) * 0.9;
    rig.kneeR.rotation.x = Math.max(0, swing) * 0.9;
    rig.armL.rotation.set(-swing * 0.4, 0, 0.02);
    rig.armR.rotation.set(swing * 0.4, 0, -0.02);
    return;
  }
  rig.legL.rotation.set(0, 0, 0);
  rig.legR.rotation.set(0, 0, 0);
  rig.kneeL.rotation.x = 0;
  rig.kneeR.rotation.x = 0;
  if (pose === "error") {
    rig.armL.rotation.set(0.32, 0, 0.08);
    rig.armR.rotation.set(0.32, 0, -0.08);
    rig.head.rotation.x = 0.25;
    return;
  }
  rig.armL.rotation.set(0.1, 0, 0.04);
  rig.armR.rotation.set(0.1, 0, -0.04);
}
