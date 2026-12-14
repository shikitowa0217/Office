import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { FeedEvent, UsageSnapshot } from "../shared/types";
import { applyPose, createBot, poseHeight, type Rig } from "./bots";
import { CORNER, route, WORLD, type OfficePlan, type Point } from "./layout";
import type { GoalPose, VisualBot } from "./visual";

export interface OfficeView {
  plan: OfficePlan;
  setDirector(director: () => VisualBot[]): void;
  setUsage(usage: UsageSnapshot | null): void;
  setEvents(events: FeedEvent[]): void;
  resize(): void;
}

const MONGOLIA: Array<[number, number]> = [
  [87.8, 49.1],
  [90.2, 50.0],
  [93.5, 49.4],
  [96.2, 50.6],
  [99.0, 51.6],
  [102.5, 51.7],
  [105.8, 51.4],
  [109.5, 49.6],
  [112.8, 49.3],
  [116.2, 50.2],
  [119.2, 50.4],
  [119.9, 49.2],
  [118.8, 47.8],
  [116.0, 46.2],
  [114.2, 45.0],
  [111.5, 44.2],
  [105.8, 41.6],
  [102.0, 42.0],
  [97.5, 42.7],
  [95.5, 43.8],
  [91.2, 45.1],
  [88.8, 47.6],
  [87.6, 48.6],
];

interface Actor {
  id: string;
  rig: Rig;
  tag: HTMLButtonElement;
  shortEl: HTMLElement;
  fullEl: HTMLElement;
  short: string;
  full: string;
  x: number;
  z: number;
  posKey: string;
  waypoints: Point[];
  goal: GoalPose;
  facing: number;
  appliedFacing: number;
  appliedPose: string;
  carryOn: boolean;
}

function worldToCanvas(x: number, z: number, texW: number, texH: number): [number, number] {
  const u = (x + WORLD.width / 2) / WORLD.width;
  const v = (WORLD.depth / 2 - z) / WORLD.depth;
  return [u * texW, (1 - v) * texH];
}

function shortName(name: string): string {
  const chars = [...name];
  if (chars.length <= 14) return name;
  return `${chars.slice(0, 13).join("")}…`;
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOffice(container: HTMLElement, plan: OfficePlan): OfficeView {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(0x141311, 1);
  renderer.domElement.className = "gl";
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x141311);
  const camera = new PerspectiveCamera(38, 1, 0.1, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = true;
  controls.minDistance = 6;
  controls.maxDistance = 80;
  controls.maxPolarAngle = Math.PI / 2.08;
  controls.minPolarAngle = 0.32;
  controls.zoomSpeed = 0.75;
  controls.rotateSpeed = 0.65;

  const labels = new CSS2DRenderer();
  labels.domElement.className = "labels";
  container.appendChild(labels.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new Vector2(1, 1), 0.1, 0.28, 0.94);
  composer.addPass(bloomPass);

  const hemi = new HemisphereLight(0xf3ecdf, 0x3a342c, 1.05);
  const key = new DirectionalLight(0xfff4e6, 0.72);
  key.position.set(-7, 14, 10);
  const fill = new DirectionalLight(0xdfe6ea, 0.28);
  fill.position.set(9, 8, 4);
  const ambient = new AmbientLight(0xf7f1e6, 0.28);
  scene.add(hemi, key, fill, ambient);

  const wood = new MeshLambertMaterial({ color: 0x7a5840 });
  const woodDark = new MeshLambertMaterial({ color: 0x4e392b });
  const plaster = new MeshLambertMaterial({ color: 0x7c776e });
  const frameMat = new MeshLambertMaterial({ color: 0x2c2c2c });
  const frameEdge = new MeshLambertMaterial({ color: 0xa3a097 });
  const glassMat = new MeshLambertMaterial({
    color: 0xb7c2c4,
    transparent: true,
    opacity: 0.16,
    depthWrite: true,
  });
  const potMat = new MeshLambertMaterial({ color: 0x5a5048 });
  const leafMat = new MeshLambertMaterial({ color: 0x3e5a45 });
  const leafMat2 = new MeshLambertMaterial({ color: 0x4d6a50 });
  const cushionA = new MeshLambertMaterial({ color: 0x3d4558 });
  const cushionB = new MeshLambertMaterial({ color: 0x6a4a4a });
  const paperMat = new MeshLambertMaterial({ color: 0xb3a894 });
  const ink = new MeshLambertMaterial({ color: 0x243044 });
  const rackMat = new MeshLambertMaterial({ color: 0x242424 });
  const counterMat = new MeshLambertMaterial({ color: 0x5c5348 });
  const lanternMat = new MeshBasicMaterial({ color: 0x7a6550 });
  const groundMat = new MeshLambertMaterial({ color: 0x12110f });
  const notebookMat = new MeshLambertMaterial({ color: 0x3a3834 });

  const ground = new Mesh(new PlaneGeometry(90, 90), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  const carpet = makeCarpet(renderer, plan);
  const floor = new Mesh(new PlaneGeometry(WORLD.width, WORLD.depth), new MeshLambertMaterial({ map: carpet }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  scene.add(floor);

  buildShell(scene, plaster, frameMat, frameEdge, glassMat);
  buildDesks(scene, plan, wood, woodDark, notebookMat);
  buildDecor(scene, plan, {
    potMat,
    leafMat,
    leafMat2,
    cushionA,
    cushionB,
    paperMat,
    ink,
    counterMat,
    lanternMat,
    frameMat,
    wood,
  });

  const usageCanvas = document.createElement("canvas");
  usageCanvas.width = 2048;
  usageCanvas.height = 1024;
  const usageTex = canvasTexture(usageCanvas, renderer);
  const usageGroup = new Group();
  usageGroup.position.set(7.6, 1.55, 5.15);
  usageGroup.rotation.x = -0.42;
  const usageBack = new Mesh(new BoxGeometry(5.35, 2.55, 0.08), frameMat);
  const usageScreen = new Mesh(new PlaneGeometry(5.1, 2.35), new MeshBasicMaterial({ map: usageTex }));
  usageScreen.position.z = 0.05;
  usageGroup.add(usageBack, usageScreen);
  scene.add(usageGroup);

  const chart = makeScreen(renderer);
  const map = makeScreen(renderer);
  const terminal = makeScreen(renderer);
  placeScreen(scene, chart.mesh, 6.15, 1.5, -9.52, frameMat);
  placeScreen(scene, map.mesh, 9.15, 1.5, -9.52, frameMat);
  placeScreen(scene, terminal.mesh, 12.05, 1.42, -9.52, frameMat);

  const leds = buildRacks(scene, rackMat);
  let usage: UsageSnapshot | null = null;
  let events: FeedEvent[] = [];
  let usageKey = "";

  const actors = new Map<string, Actor>();
  let director: () => VisualBot[] = () => [];
  let interacting = false;
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", () => {
    interacting = false;
  });

  let bloom = !reduceMotion;
  let fpsMode: "warmup" | "measure" | "done" = "warmup";
  let fpsMark = performance.now();
  let fpsFrames = 0;
  let screenAcc = 0;
  let last = performance.now();
  let userMoved = false;
  controls.addEventListener("start", () => {
    userMoved = true;
  });

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const narrow = w < 760;
    camera.aspect = w / Math.max(h, 1);
    camera.fov = narrow ? 52 : 38;
    camera.updateProjectionMatrix();
    if (!userMoved) {
      if (narrow) {
        camera.fov = 68;
        camera.position.set(0, 32, 30);
        controls.target.set(0, 0, 0);
      } else {
        camera.fov = 36;
        camera.position.set(-0.6, 18.2, 21.2);
        controls.target.set(-1.4, 0, -0.6);
      }
      camera.updateProjectionMatrix();
      controls.update();
    }
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    labels.setSize(w, h);
    bloomPass.resolution.set(w * dpr, h * dpr);
  }

  function drawUsage() {
    const ctx = usageCanvas.getContext("2d");
    if (!ctx) return;
    const w = usageCanvas.width;
    const h = usageCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#1c1e22";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8d867a";
    ctx.font = "600 72px 'Noto Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Weekly usage left", w / 2, 180);
    if (!usage) {
      ctx.fillStyle = "#e4ddd0";
      ctx.font = "600 150px 'Noto Sans', sans-serif";
      ctx.fillText("No data yet", w / 2, 520);
    } else {
      const pct = `${usage.percentLeft}%`;
      ctx.fillStyle = "#e7e1d6";
      ctx.font = "600 210px 'Noto Sans', sans-serif";
      ctx.fillText(pct, w / 2, 430);
      const barW = 1400;
      const barX = (w - barW) / 2;
      ctx.fillStyle = "#2a2d32";
      ctx.fillRect(barX, 620, barW, 36);
      ctx.fillStyle = "#8d7a58";
      ctx.fillRect(barX, 620, barW * Math.max(0, Math.min(100, usage.percentLeft)) / 100, 36);
      const when = new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      }).format(new Date(usage.resetsAt));
      ctx.fillStyle = "#c9c2b4";
      ctx.font = "500 64px 'Noto Sans', sans-serif";
      ctx.fillText(`Resets ${when}`, w / 2, 780);
      if (usage.note) {
        ctx.font = "400 48px 'Noto Sans', sans-serif";
        ctx.fillStyle = "#a39c90";
        ctx.fillText(usage.note, w / 2, 880);
      }
    }
    usageTex.needsUpdate = true;
    document.documentElement.dataset.usage = usage ? String(usage.percentLeft) : "none";
  }

  function drawChart() {
    const ctx = chart.ctx;
    const w = chart.canvas.width;
    const h = chart.canvas.height;
    ctx.fillStyle = "#14181a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#7f8a86";
    ctx.font = "600 36px 'Noto Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("chart", 36, 48);
    ctx.strokeStyle = "rgba(180, 190, 184, 0.18)";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const y = 120 + i * 80;
      ctx.beginPath();
      ctx.moveTo(48, y);
      ctx.lineTo(w - 48, y);
      ctx.stroke();
    }
    if (!reduceMotion) {
      const sweep = ((performance.now() / 40) % (w - 80)) + 40;
      ctx.fillStyle = "rgba(210, 206, 190, 0.07)";
      ctx.fillRect(sweep, 110, 18, h - 180);
    }
    if (usage) {
      const barH = 40 + (usage.percentLeft / 100) * 280;
      ctx.fillStyle = "#8d7a58";
      ctx.fillRect(w / 2 - 70, 460 - barH, 140, barH);
      ctx.fillStyle = "#e4ddd0";
      ctx.font = "600 54px 'Noto Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${usage.percentLeft}%`, w / 2, 520);
    } else {
      ctx.fillStyle = "#d9d3c6";
      ctx.font = "600 54px 'Noto Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("No data yet", w / 2, 320);
    }
    chart.tex.needsUpdate = true;
  }

  function drawMap() {
    const ctx = map.ctx;
    const w = map.canvas.width;
    const h = map.canvas.height;
    ctx.fillStyle = "#14181c";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#7f8a90";
    ctx.font = "600 36px 'Noto Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("map", 36, 48);
    const lons = MONGOLIA.map((p) => p[0]);
    const lats = MONGOLIA.map((p) => p[1]);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const project = (lon: number, lat: number): [number, number] => {
      const x = 140 + ((lon - minLon) / (maxLon - minLon)) * (w - 280);
      const y = 140 + ((maxLat - lat) / (maxLat - minLat)) * (h - 260);
      return [x, y];
    };
    ctx.beginPath();
    MONGOLIA.forEach(([lon, lat], index) => {
      const [x, y] = project(lon, lat);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "#243038";
    ctx.fill();
    ctx.strokeStyle = "#9aa7a4";
    ctx.lineWidth = 4;
    ctx.stroke();
    const [dx, dy] = project(106.9, 47.9);
    if (!reduceMotion) {
      const ring = ((performance.now() / 18) % 70) + 8;
      ctx.beginPath();
      ctx.arc(dx, dy, ring, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(190, 198, 190, ${0.35 * (1 - ring / 78)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = "#d5d0c4";
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();
    map.tex.needsUpdate = true;
  }

  function drawTerminal() {
    const ctx = terminal.ctx;
    const w = terminal.canvas.width;
    const h = terminal.canvas.height;
    ctx.fillStyle = "#121614";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8ea898";
    ctx.font = "600 36px 'Noto Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("status", 36, 48);
    ctx.font = "400 34px 'Noto Sans', sans-serif";
    ctx.fillStyle = "#c5d5c8";
    const lines = events.slice(0, 8).map((event) => {
      const text = [...`${event.bot}  ${event.state}  ${event.text}`].slice(0, 42).join("");
      return text;
    });
    if (lines.length === 0) lines.push("awaiting status");
    lines.forEach((line, index) => {
      ctx.fillText(line, 36, 120 + index * 52);
    });
    if (!reduceMotion && Math.floor(performance.now() / 500) % 2 === 0) {
      ctx.fillStyle = "#9dbaa4";
      ctx.fillRect(36, 136 + lines.length * 52, 18, 6);
    }
    terminal.tex.needsUpdate = true;
  }

  function sync(list: VisualBot[]) {
    const keep = new Set(list.map((bot) => bot.id));
    for (const [id, actor] of actors) {
      if (keep.has(id)) continue;
      scene.remove(actor.rig.group);
      actor.tag.remove();
      actors.delete(id);
    }
    for (const visual of list) {
      let actor = actors.get(visual.id);
      if (!actor) {
        actor = spawn(visual);
        actors.set(visual.id, actor);
      }
      const posKey = `${visual.x.toFixed(3)}|${visual.z.toFixed(3)}`;
      if (actor.posKey !== posKey) {
        actor.waypoints = route({ x: actor.x, z: actor.z }, { x: visual.x, z: visual.z });
        actor.posKey = posKey;
        actor.facing = visual.facing;
      }
      actor.goal = visual.pose;
      actor.facing = visual.facing;
      if (actor.carryOn !== visual.carry) {
        actor.rig.carry.visible = visual.carry;
        actor.carryOn = visual.carry;
      }
      const goal = `${visual.x.toFixed(2)},${visual.z.toFixed(2)}`;
      if (actor.tag.dataset.goal !== goal) actor.tag.dataset.goal = goal;
      const short = shortName(visual.name);
      const full = [visual.name, visual.department, visual.detail].filter((line) => line.length > 0).join("\n");
      if (actor.short !== short) {
        actor.shortEl.textContent = short;
        actor.short = short;
      }
      if (actor.full !== full) {
        actor.fullEl.textContent = full;
        actor.full = full;
      }
      const label = visual.department ? `${visual.name}, ${visual.department}` : visual.name;
      if (actor.tag.getAttribute("aria-label") !== label) actor.tag.setAttribute("aria-label", label);
    }
  }

  function spawn(visual: VisualBot): Actor {
    const rig = createBot(visual.color, visual.accessory);
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "nametag";
    const shortEl = document.createElement("span");
    shortEl.className = "tag-short";
    const fullEl = document.createElement("span");
    fullEl.className = "tag-full";
    tag.append(shortEl, fullEl);
    tag.addEventListener("click", (event) => {
      event.stopPropagation();
      tag.classList.toggle("open");
    });
    const label = new CSS2DObject(tag);
    label.position.set(0, 1.46, 0);
    label.center.set(0.5, 1);
    rig.group.add(label);
    rig.group.position.set(visual.x, poseHeight(visual.pose), visual.z);
    rig.group.rotation.y = visual.facing;
    scene.add(rig.group);
    applyPose(rig, visual.pose, 0, reduceMotion);
    return {
      id: visual.id,
      rig,
      tag,
      shortEl,
      fullEl,
      short: "",
      full: "",
      x: visual.x,
      z: visual.z,
      posKey: `${visual.x.toFixed(3)}|${visual.z.toFixed(3)}`,
      waypoints: [],
      goal: visual.pose,
      facing: visual.facing,
      appliedFacing: visual.facing,
      appliedPose: visual.pose,
      carryOn: false,
    };
  }

  function stepActors(dt: number, time: number) {
    for (const actor of actors.values()) {
      const wp = actor.waypoints[0];
      if (!wp) {
        if (actor.appliedFacing !== actor.facing) {
          actor.rig.group.rotation.y = actor.facing;
          actor.appliedFacing = actor.facing;
        }
        settleY(actor, poseHeight(actor.goal), dt);
        if (actor.goal === "work") applyPose(actor.rig, "work", time, reduceMotion);
        else if (actor.appliedPose !== actor.goal) {
          applyPose(actor.rig, actor.goal, 0, reduceMotion);
          actor.appliedPose = actor.goal;
        }
        const here = `${actor.x.toFixed(2)},${actor.z.toFixed(2)}`;
        if (actor.tag.dataset.xz !== here) actor.tag.dataset.xz = here;
        continue;
      }
      const dx = wp.x - actor.x;
      const dz = wp.z - actor.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.04) {
        actor.x = wp.x;
        actor.z = wp.z;
        actor.waypoints.shift();
        actor.rig.group.position.x = actor.x;
        actor.rig.group.position.z = actor.z;
        if (actor.waypoints.length === 0) {
          actor.rig.group.rotation.y = actor.facing;
          actor.appliedFacing = actor.facing;
        }
        continue;
      }
      const step = Math.min(dist, 3.4 * dt);
      actor.x += (dx / dist) * step;
      actor.z += (dz / dist) * step;
      actor.rig.group.position.x = actor.x;
      actor.rig.group.position.z = actor.z;
      actor.rig.group.rotation.y = Math.atan2(dx, dz);
      actor.appliedFacing = Number.NaN;
      actor.appliedPose = "walk";
      settleY(actor, 0, dt);
      applyPose(actor.rig, "walk", time, reduceMotion);
      const here = `${actor.x.toFixed(2)},${actor.z.toFixed(2)}`;
      if (actor.tag.dataset.xz !== here) actor.tag.dataset.xz = here;
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (fpsMode !== "done" && bloom) {
      if (fpsMode === "warmup" && now - fpsMark > 2500) {
        fpsMode = "measure";
        fpsMark = now;
        fpsFrames = 0;
      } else if (fpsMode === "measure") {
        fpsFrames += 1;
        if (now - fpsMark > 2000) {
          const fps = (fpsFrames * 1000) / (now - fpsMark);
          fpsMode = "done";
          if (fps < 45) bloom = false;
        }
      }
    }
    const dpr = window.devicePixelRatio || 1;
    if (renderer.getPixelRatio() !== dpr) resize();
    sync(director());
    stepActors(dt, now / 1000);
    if (!reduceMotion) blink(leds, now / 1000);
    screenAcc += dt;
    if (screenAcc > 0.12) {
      screenAcc = 0;
      drawChart();
      drawMap();
      drawTerminal();
    }
    if (interacting) controls.update();
    labels.render(scene, camera);
    if (bloom) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  resize();
  drawUsage();
  drawChart();
  drawMap();
  drawTerminal();
  requestAnimationFrame(frame);
  window.addEventListener("resize", resize);

  return {
    plan,
    setDirector(next) {
      director = next;
    },
    setUsage(next) {
      const key = next ? `${next.percentLeft}|${next.resetsAt}|${next.note ?? ""}|${next.updatedAt}` : "";
      usage = next;
      if (key !== usageKey) {
        usageKey = key;
        drawUsage();
      }
    },
    setEvents(next) {
      events = next;
    },
    resize,
  };
}

function settleY(actor: Actor, target: number, dt: number) {
  const y = actor.rig.group.position.y;
  if (y === target) return;
  if (Math.abs(y - target) < 0.0008) actor.rig.group.position.y = target;
  else actor.rig.group.position.y = y + (target - y) * Math.min(1, dt * 8);
}

function blink(leds: Mesh[], time: number) {
  for (let i = 0; i < leds.length; i++) {
    const on = Math.floor(time * 0.65 + i * 0.41) % 5 === 0;
    const mat = leds[i]!.material as MeshBasicMaterial;
    const next = on ? 0xc8efd6 : 0x1a3326;
    if (mat.color.getHex() !== next) mat.color.setHex(next);
  }
}

function canvasTexture(canvas: HTMLCanvasElement, renderer: WebGLRenderer): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeCarpet(renderer: WebGLRenderer, plan: OfficePlan): CanvasTexture {
  const max = renderer.capabilities.maxTextureSize || 4096;
  const texW = Math.min(4096, max);
  const texH = Math.max(2, Math.round(texW * (WORLD.depth / WORLD.width)));
  const canvas = document.createElement("canvas");
  canvas.width = texW;
  canvas.height = texH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("carpet canvas unavailable");
  ctx.fillStyle = "#6a655c";
  ctx.fillRect(0, 0, texW, texH);
  const rand = seeded(0xc0ffee);
  ctx.strokeStyle = "rgba(255,248,236,0.035)";
  for (let i = 0; i < 1800; i++) {
    const x = rand() * texW;
    const y = rand() * texH;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand() * 18, y + rand() * 4);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const zone of plan.zones) {
    if (!zone.label || !zone.labelAt) continue;
    const [cx, cy] = worldToCanvas(zone.labelAt.x, zone.labelAt.z, texW, texH);
    const maxPx = (Math.min(zone.x1 - zone.x0, 12) / WORLD.width) * texW * 0.82;
    let size = 168;
    ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    while (size > 48 && ctx.measureText(zone.label).width > maxPx) {
      size -= 4;
      ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    }
    ctx.fillStyle = "rgba(18, 14, 10, 0.38)";
    ctx.fillText(zone.label, cx + Math.max(2, size * 0.02), cy + Math.max(2, size * 0.02));
    ctx.fillStyle = "#f1ebe1";
    ctx.fillText(zone.label, cx, cy);
  }
  return canvasTexture(canvas, renderer);
}

function wall(scene: Scene, mat: Material, x: number, z: number, w: number, d: number, h = 2.2) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
  mesh.position.set(x, h / 2, z);
  scene.add(mesh);
  return mesh;
}

function buildShell(
  scene: Scene,
  plaster: Material,
  frame: Material,
  edge: Material,
  glass: Material,
) {
  wall(scene, plaster, 0, WORLD.depth / 2, WORLD.width, 0.14);
  wall(scene, plaster, WORLD.width / 2, 0, 0.14, WORLD.depth);
  wall(scene, plaster, -WORLD.width / 2, 4, 0.14, 12);
  wall(scene, plaster, 5.4, -WORLD.depth / 2, 17.2, 0.14);
  wall(scene, plaster, 3.35, -6, 0.12, 8);
  wall(scene, plaster, 5.3, CORNER.z1, 3.9, 0.12);
  wall(scene, plaster, 11.5, CORNER.z1, 5, 0.12);

  const glassWest = wall(scene, glass, CORNER.x0, -6, 0.05, 8, 2.15);
  glassWest.position.y = 1.08;
  const glassNorth = wall(scene, glass, -8.58, CORNER.z0, 10.85, 0.05, 2.15);
  glassNorth.position.y = 1.08;
  const glassSouth = wall(scene, glass, -8.58, CORNER.z1, 10.85, 0.05, 2.15);
  glassSouth.position.y = 1.08;
  const eastA = wall(scene, glass, CORNER.x1, -8.1, 0.05, 3.8, 2.15);
  eastA.position.y = 1.08;
  const eastB = wall(scene, glass, CORNER.x1, -3.3, 0.05, 2.6, 2.15);
  eastB.position.y = 1.08;

  framePost(scene, frame, edge, CORNER.x0, CORNER.z0);
  framePost(scene, frame, edge, CORNER.x0, CORNER.z1);
  framePost(scene, frame, edge, CORNER.x1, CORNER.z0);
  framePost(scene, frame, edge, CORNER.x1, CORNER.z1);
  framePost(scene, frame, edge, CORNER.x1, -6.2);
  framePost(scene, frame, edge, CORNER.x1, -4.5);
  beam(scene, frame, -8.58, CORNER.z0, 10.9, 0.08);
  beam(scene, frame, -8.58, CORNER.z1, 10.9, 0.08);
  beam(scene, frame, CORNER.x0, -6, 0.08, 8);
  beam(scene, frame, CORNER.x1, -8.1, 0.08, 3.8);
  beam(scene, frame, CORNER.x1, -3.3, 0.08, 2.6);
}

function framePost(scene: Scene, frame: Material, edge: Material, x: number, z: number) {
  const post = new Mesh(new BoxGeometry(0.09, 2.2, 0.09), frame);
  post.position.set(x, 1.1, z);
  const line = new Mesh(new BoxGeometry(0.025, 2.2, 0.025), edge);
  line.position.set(x + 0.045, 1.1, z + 0.045);
  scene.add(post, line);
}

function beam(scene: Scene, mat: Material, x: number, z: number, w: number, d: number) {
  const top = new Mesh(new BoxGeometry(w, 0.08, d), mat);
  top.position.set(x, 2.16, z);
  const bottom = new Mesh(new BoxGeometry(w, 0.06, d), mat);
  bottom.position.set(x, 0.04, z);
  scene.add(top, bottom);
}

function buildDesks(
  scene: Scene,
  plan: OfficePlan,
  wood: Material,
  woodDark: Material,
  notebook: Material,
) {
  const topGeo = new BoxGeometry(1.35, 0.06, 0.68);
  const legGeo = new BoxGeometry(0.06, 0.7, 0.06);
  const bookGeo = new BoxGeometry(0.42, 0.03, 0.3);
  for (const zone of [...plan.zones, ...plan.spares]) {
    const desk = new Group();
    desk.position.set(zone.desk.x, 0, zone.desk.z);
    const top = new Mesh(topGeo, wood);
    top.position.y = 0.74;
    desk.add(top);
    for (const [lx, lz] of [
      [-0.58, -0.26],
      [0.58, -0.26],
      [-0.58, 0.26],
      [0.58, 0.26],
    ] as const) {
      const leg = new Mesh(legGeo, woodDark);
      leg.position.set(lx, 0.35, lz);
      desk.add(leg);
    }
    const book = new Mesh(bookGeo, notebook);
    book.position.set(0.15, 0.79, 0);
    desk.add(book);
    const seat = new Mesh(new BoxGeometry(0.42, 0.06, 0.42), woodDark);
    seat.position.set(0, 0.46, 0.72);
    const back = new Mesh(new BoxGeometry(0.42, 0.4, 0.06), woodDark);
    back.position.set(0, 0.7, 0.9);
    desk.add(seat, back);
    scene.add(desk);
  }
}

function buildDecor(
  scene: Scene,
  plan: OfficePlan,
  mats: {
    potMat: Material;
    leafMat: Material;
    leafMat2: Material;
    cushionA: Material;
    cushionB: Material;
    paperMat: Material;
    ink: Material;
    counterMat: Material;
    lanternMat: Material;
    frameMat: Material;
    wood: Material;
  },
) {
  for (const [x, z, scale, alt] of [
    [-12.85, -8.85, 1, false],
    [13.15, -8.9, 1.1, true],
    [-13.15, 9.15, 1.15, false],
    [12.7, 9.05, 0.9, true],
    [0.15, 3.55, 0.85, false],
  ] as const) {
    plant(scene, x, z, scale, alt ? mats.leafMat2 : mats.leafMat, mats.potMat);
  }
  plan.seats.forEach((seat, index) => {
    const cushion = new Mesh(new CylinderGeometry(0.34, 0.38, 0.1, 10), index % 2 === 0 ? mats.cushionA : mats.cushionB);
    cushion.position.set(seat.x, 0.05, seat.z);
    scene.add(cushion);
  });

  const shoji = new Group();
  shoji.position.set(-0.15, 0, 6.35);
  shoji.scale.setScalar(0.72);
  const stileL = new Mesh(new BoxGeometry(0.06, 1.55, 0.06), mats.frameMat);
  stileL.position.set(-0.7, 0.78, 0);
  const stileR = stileL.clone();
  stileR.position.x = 0.7;
  const paper = new Mesh(new PlaneGeometry(1.28, 1.35), mats.paperMat);
  paper.position.y = 0.82;
  const rail = new Mesh(new BoxGeometry(1.46, 0.05, 0.06), mats.frameMat);
  rail.position.y = 1.52;
  shoji.add(stileL, stileR, paper, rail);
  scene.add(shoji);

  const banner = new Group();
  banner.position.set(-13.35, 0, 5.7);
  const pole = new Mesh(new CylinderGeometry(0.035, 0.035, 1.9, 8), mats.frameMat);
  pole.position.y = 0.95;
  const flag = new Mesh(new PlaneGeometry(0.42, 1.35), mats.ink);
  flag.position.set(0.24, 1.15, 0);
  flag.rotation.y = Math.PI / 2;
  const bloom = new Mesh(new CylinderGeometry(0.09, 0.09, 0.03, 8), mats.paperMat);
  bloom.position.set(0.24, 1.35, 0);
  bloom.rotation.z = Math.PI / 2;
  banner.add(pole, flag, bloom);
  scene.add(banner);

  const counter = new Mesh(new BoxGeometry(3.2, 0.9, 0.7), mats.counterMat);
  counter.position.set(7.2, 0.45, 8.35);
  const kettle = new Mesh(new CylinderGeometry(0.12, 0.14, 0.22, 8), mats.frameMat);
  kettle.position.set(6.3, 1.02, 8.35);
  scene.add(counter, kettle);

  for (const [x, z] of [
    [-6.4, 7.4],
    [5.6, 6.4],
  ] as const) {
    const stand = new Mesh(new CylinderGeometry(0.03, 0.03, 1.5, 6), mats.frameMat);
    stand.position.set(x, 0.75, z);
    const lamp = new Mesh(new IcosahedronGeometry(0.16, 0), mats.lanternMat);
    lamp.position.set(x, 1.55, z);
    scene.add(stand, lamp);
  }

  const shelf = new Mesh(new BoxGeometry(1.4, 0.08, 0.38), mats.wood);
  shelf.position.set(4.35, 1.05, -8.55);
  scene.add(shelf);
  for (let i = 0; i < 3; i++) {
    const figure = createBot(["#5c5348", "#3e4a55", "#5a3e48"][i]!, "none").group;
    figure.scale.setScalar(0.32);
    figure.position.set(3.9 + i * 0.38, 1.09, -8.55);
    figure.rotation.y = 0.4;
    scene.add(figure);
  }
}

function plant(scene: Scene, x: number, z: number, scale: number, leaf: Material, potMat: Material) {
  const pot = new Mesh(new CylinderGeometry(0.16 * scale, 0.12 * scale, 0.22 * scale, 8), potMat);
  pot.position.set(x, 0.11 * scale, z);
  const foliage = new Mesh(new IcosahedronGeometry(0.26 * scale, 0), leaf);
  foliage.position.set(x, 0.42 * scale, z);
  const side = new Mesh(new IcosahedronGeometry(0.16 * scale, 0), leaf);
  side.position.set(x + 0.12 * scale, 0.32 * scale, z + 0.05);
  scene.add(pot, foliage, side);
}

function makeScreen(renderer: WebGLRenderer): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: Texture; mesh: Mesh } {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("screen canvas unavailable");
  const tex = canvasTexture(canvas, renderer);
  tex.minFilter = LinearFilter;
  const mesh = new Mesh(new PlaneGeometry(2.55, 1.55), new MeshBasicMaterial({ map: tex }));
  return { canvas, ctx, tex, mesh };
}

function placeScreen(scene: Scene, mesh: Mesh, x: number, y: number, z: number, frame: Material) {
  const bezel = new Mesh(new BoxGeometry(2.75, 1.75, 0.06), frame);
  bezel.position.set(x, y, z - 0.03);
  mesh.position.set(x, y, z);
  scene.add(bezel, mesh);
}

function buildRacks(scene: Scene, rackMat: Material): Mesh[] {
  const leds: Mesh[] = [];
  const ledGeo = new BoxGeometry(0.07, 0.07, 0.03);
  for (const z of [7.15, 8.55]) {
    const rack = new Mesh(new BoxGeometry(0.78, 1.7, 0.48), rackMat);
    rack.position.set(4.15, 0.85, z);
    scene.add(rack);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const led = new Mesh(ledGeo, new MeshBasicMaterial({ color: 0x1a3326 }));
        led.position.set(3.82 + col * 0.16, 0.32 + row * 0.22, z + 0.26);
        scene.add(led);
        leds.push(led);
      }
    }
  }
  return leds;
}
