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
import type { GoalPose } from "./visual";

export const LOUNGE_DROP = -0.34;

const paper = new MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.9 });
const board = new MeshStandardMaterial({ color: 0x4a4038, roughness: 0.7 });
const clip = new MeshStandardMaterial({ color: 0x8a8680, roughness: 0.35, metalness: 0.8 });
const headsetMat = new MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5 });
const mugMat = new MeshStandardMaterial({ color: 0x6a5348, roughness: 0.4 });
const folderMat = new MeshStandardMaterial({ color: 0x6e6248, roughness: 0.8 });
const packetMat = new MeshStandardMaterial({ color: 0xb5a67c, roughness: 0.85 });
const outlineMat = new LineBasicMaterial({ color: 0xb4b4b4 });

export interface Rig {
  group: Group;
  legL: Group;
  legR: Group;
  armL: Group;
  armR: Group;
  carry: Mesh;
}

export function poseHeight(pose: GoalPose | "walk"): number {
  return pose === "lounge" ? LOUNGE_DROP : 0;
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

export function createBot(colorHex: string, accessory: string): Rig {
  const { color, outline } = profileFill(colorHex);
  const mat = new MeshStandardMaterial({ color, roughness: 0.82, metalness: 0 });
  const hairColor = color.clone();
  if (outline) hairColor.set("#3a3a3a");
  else hairColor.multiplyScalar(0.72);
  const hairMat = new MeshStandardMaterial({ color: hairColor, roughness: 0.9 });
  const group = new Group();

  part(group, 0.36, 0.42, 0.2, mat, 0, 0.72, 0, outline);
  part(group, 0.28, 0.26, 0.24, mat, 0, 1.08, 0, outline);
  part(group, 0.3, 0.1, 0.26, hairMat, 0, 1.24, 0, outline);
  part(group, 0.07, 0.18, 0.22, hairMat, -0.15, 1.08, 0.03, outline);
  part(group, 0.07, 0.18, 0.22, hairMat, 0.15, 1.08, 0.03, outline);
  part(group, 0.06, 0.05, 0.05, mat, 0, 1.06, 0.14, false);

  const legL = new Group();
  legL.position.set(-0.1, 0.5, 0);
  const legR = new Group();
  legR.position.set(0.1, 0.5, 0);
  part(legL, 0.11, 0.46, 0.13, mat, 0, -0.23, 0, outline);
  part(legR, 0.11, 0.46, 0.13, mat, 0, -0.23, 0, outline);

  const armL = new Group();
  armL.position.set(-0.25, 0.86, 0);
  const armR = new Group();
  armR.position.set(0.25, 0.86, 0);
  part(armL, 0.09, 0.4, 0.1, mat, 0, -0.18, 0, outline);
  part(armR, 0.09, 0.4, 0.1, mat, 0, -0.18, 0, outline);

  if (accessory === "clipboard") {
    const pad = new Mesh(new BoxGeometry(0.2, 0.28, 0.02), board);
    pad.position.set(0.01, -0.34, 0.08);
    const sheet = new Mesh(new BoxGeometry(0.14, 0.18, 0.008), paper);
    sheet.position.set(0.01, -0.32, 0.095);
    const clasp = new Mesh(new BoxGeometry(0.08, 0.03, 0.018), clip);
    clasp.position.set(0.01, -0.2, 0.1);
    armL.add(pad, sheet, clasp);
  } else if (accessory === "mug") {
    const cup = new Mesh(new CylinderGeometry(0.05, 0.045, 0.1, 8), mugMat);
    cup.position.set(0, -0.34, 0.07);
    const handle = new Mesh(new TorusGeometry(0.034, 0.012, 4, 8, Math.PI), mugMat);
    handle.position.set(0.06, -0.34, 0.07);
    handle.rotation.y = Math.PI / 2;
    armR.add(cup, handle);
  } else if (accessory === "folder") {
    const folder = new Mesh(new BoxGeometry(0.16, 0.22, 0.028), folderMat);
    folder.position.set(0, -0.32, 0.07);
    armR.add(folder);
  } else if (accessory === "headset") {
    const band = new Mesh(new TorusGeometry(0.15, 0.016, 6, 12, Math.PI), headsetMat);
    band.rotation.z = Math.PI;
    band.rotation.y = Math.PI / 2;
    band.position.set(0, 1.18, 0);
    const earL = new Mesh(new BoxGeometry(0.05, 0.09, 0.07), headsetMat);
    earL.position.set(-0.16, 1.08, 0);
    const earR = earL.clone();
    earR.position.x = 0.16;
    group.add(band, earL, earR);
  }

  const carry = new Mesh(new BoxGeometry(0.16, 0.1, 0.035), packetMat);
  carry.position.set(0.16, 0.78, 0.14);
  carry.visible = false;

  group.add(legL, legR, armL, armR, carry);
  group.traverse((node) => {
    if ((node as Mesh).isMesh) node.castShadow = true;
  });
  return { group, legL, legR, armL, armR, carry };
}

export function applyPose(rig: Rig, pose: GoalPose | "walk", time: number, reduceMotion: boolean): void {
  if (pose === "lounge") {
    rig.legL.rotation.x = -1.25;
    rig.legR.rotation.x = -1.25;
    rig.armL.rotation.set(0.18, 0, 0.08);
    rig.armR.rotation.set(0.18, 0, -0.08);
    return;
  }
  if (pose === "walk") {
    const swing = reduceMotion ? 0.2 : Math.sin(time * 7.2) * 0.42;
    rig.legL.rotation.x = swing;
    rig.legR.rotation.x = -swing;
    rig.armL.rotation.set(-swing * 0.4, 0, 0.02);
    rig.armR.rotation.set(swing * 0.4, 0, -0.02);
    return;
  }
  rig.legL.rotation.x = 0;
  rig.legR.rotation.x = 0;
  if (pose === "work") {
    const tap = reduceMotion ? 0 : Math.sin(time * 2.5) * 0.045;
    rig.armL.rotation.set(-0.5, 0, 0.04);
    rig.armR.rotation.set(-0.95 + tap, 0, -0.04);
    return;
  }
  if (pose === "error") {
    rig.armL.rotation.set(0.32, 0, 0.08);
    rig.armR.rotation.set(0.32, 0, -0.08);
    return;
  }
  rig.armL.rotation.set(0.1, 0, 0.04);
  rig.armR.rotation.set(0.1, 0, -0.04);
}
