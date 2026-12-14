import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type Material,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { FeedEvent, UsageSnapshot } from "../shared/types";
import { applyPose, createBot, poseHeight, type Rig } from "./bots";
import { route, type OfficePlan, type Point } from "./layout";
import { mergeStatic } from "./merge";
import { createPalette } from "./props";
import { buildDecor, buildDesks, buildFloor, buildRacks, buildShell, type DeskMonitor } from "./scenery";
import { canvasTexture } from "./textures";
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

function shortName(name: string): string {
  const chars = [...name];
  if (chars.length <= 14) return name;
  return `${chars.slice(0, 13).join("")}…`;
}

export function createOffice(container: HTMLElement, plan: OfficePlan): OfficeView {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setClearColor(0x141311, 1);
  renderer.domElement.className = "gl";
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x141311);
  // Soft image-based light so metal, glass and screens pick up believable reflections.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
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
  composer.addPass(new OutputPass());

  const hemi = new HemisphereLight(0xf4efe6, 0x4a4238, 0.9);
  // A high sun through the windows: short, soft shadows that ground every object.
  const sun = new DirectionalLight(0xfff1de, 2.1);
  sun.position.set(6, 20, 5);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.left = -17;
  sun.shadow.camera.right = 17;
  sun.shadow.camera.top = 17;
  sun.shadow.camera.bottom = -17;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 45;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  const fill = new DirectionalLight(0xdfe8f0, 0.35);
  fill.position.set(-9, 8, 12);
  scene.add(hemi, sun, sun.target, fill);

  const pal = createPalette(renderer);
  buildFloor(scene, renderer, plan);
  buildShell(scene, pal);
  const monitors = buildDesks(scene, plan, pal);
  buildDecor(scene, plan, pal);
  const frameMat = pal.plasticDark;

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
  usageBack.castShadow = true;
  usageGroup.add(usageBack, usageScreen);
  scene.add(usageGroup);
  const usagePole = new Mesh(new CylinderGeometry(0.05, 0.05, 1.2, 12), pal.blackMetal);
  usagePole.position.set(7.6, 0.6, 4.95);
  const usageFoot = new Mesh(new BoxGeometry(1.6, 0.04, 0.6), pal.blackMetal);
  usageFoot.position.set(7.6, 0.02, 4.95);
  usagePole.castShadow = usageFoot.castShadow = true;
  scene.add(usagePole, usageFoot);

  const chart = makeScreen(renderer);
  const map = makeScreen(renderer);
  const terminal = makeScreen(renderer);
  placeScreen(scene, chart.mesh, 6.15, 1.5, -9.52, frameMat);
  placeScreen(scene, map.mesh, 9.15, 1.5, -9.52, frameMat);
  placeScreen(scene, terminal.mesh, 12.05, 1.42, -9.52, frameMat);

  const leds = buildRacks(scene, pal);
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
    lightMonitors(monitors, actors.values());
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

  // Actors are spawned later, so only scenery is baked.
  mergeStatic(scene);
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

/** A desk monitor glows while a bot is working at that desk; otherwise it is a dark glossy panel. */
function lightMonitors(monitors: DeskMonitor[], actors: Iterable<Actor>) {
  const working: Point[] = [];
  for (const actor of actors) {
    if (actor.goal === "work" && actor.waypoints.length === 0) working.push({ x: actor.x, z: actor.z });
  }
  for (const monitor of monitors) {
    const on = working.some((p) => Math.abs(p.x - monitor.stand.x) < 0.3 && Math.abs(p.z - monitor.stand.z) < 0.3);
    const next = on ? 0.85 : 0;
    if (monitor.screen.emissiveIntensity !== next) monitor.screen.emissiveIntensity = next;
  }
}

function blink(leds: Mesh[], time: number) {
  for (let i = 0; i < leds.length; i++) {
    const on = Math.floor(time * 0.65 + i * 0.41) % 5 === 0;
    const mat = leds[i]!.material as MeshBasicMaterial;
    const next = on ? 0xc8efd6 : 0x1a3326;
    if (mat.color.getHex() !== next) mat.color.setHex(next);
  }
}

function makeScreen(renderer: WebGLRenderer): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: CanvasTexture; mesh: Mesh } {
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

