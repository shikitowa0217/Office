import { Mesh, type BufferGeometry, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const KEEP_ATTRIBUTES = new Set(["position", "normal", "uv"]);

function bakedGeometry(mesh: Mesh): BufferGeometry {
  let geo = mesh.geometry.clone();
  if (geo.index) geo = geo.toNonIndexed();
  for (const name of Object.keys(geo.attributes)) {
    if (!KEEP_ATTRIBUTES.has(name)) geo.deleteAttribute(name);
  }
  geo.clearGroups();
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
}

/**
 * Bakes static scenery into one mesh per material (and shadow setting), so the
 * furnished office costs a few dozen draw calls instead of well over a thousand.
 * Meshes with children, multi-materials, or a material used only once are left alone.
 */
export function mergeStatic(root: Object3D): void {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, Mesh[]>();
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || mesh.children.length > 0 || Array.isArray(mesh.material)) return;
    const mat = mesh.material as Material;
    const key = `${mat.uuid}|${mesh.castShadow}|${mesh.receiveShadow}|${mesh.renderOrder}`;
    const list = buckets.get(key);
    if (list) list.push(mesh);
    else buckets.set(key, [mesh]);
  });
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeGeometries(meshes.map(bakedGeometry), false);
    if (!merged) continue;
    const first = meshes[0]!;
    const out = new Mesh(merged, first.material);
    out.castShadow = first.castShadow;
    out.receiveShadow = first.receiveShadow;
    out.renderOrder = first.renderOrder;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(out);
  }
}
