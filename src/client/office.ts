import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LinearFilter,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { FeedEvent, UsageSnapshot } from "../shared/types";
import { applyPose, createBot, poseHeight, workActivity, type Rig } from "./bots";
import { buildHouse, type StationScreen } from "./house";
import { LEVEL_Y, route, type Level, type OfficePlan, type Waypoint } from "./layout";
import { mergeStatic } from "./merge";
import { createPalette } from "./props";
import { canvasTexture, seeded, skyTexture } from "./textures";
import type { GoalPose, VisualBot } from "./visual";

/** Which storey is on show. "auto" follows the lead (TOWA). */
export type FloorView = "auto" | Level;

export interface OfficeView {
  plan: OfficePlan;
  setDirector(director: () => VisualBot[]): void;
  setUsage(usage: UsageSnapshot | null): void;
  setEvents(events: FeedEvent[]): void;
  setFloorView(view: FloorView): void;
  onFloorChange(listener: (level: Level) => void): void;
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

/** Lines that scroll on TOWA's laptop while she works. */
const CODE = [
  "const queue = await inbox.pending();",
  "for (const task of queue) {",
  "  const owner = team.find(task.dept);",
  "  if (!owner) { backlog.push(task); continue; }",
  "  plan.assign(owner, task);",
  "}",
  "",
  "function review(task) {",
  "  const notes = summarize(task.thread);",
  "  return notes.length < 80 ? notes : trim(notes);",
  "}",
  "",
  "status.post('towa', 'working', line);",
  "handoff.when(done).to('lead');",
  "// өнөөдрийн ажил: дараалал цэгцлэх",
  "await sleep(minutes(5));",
];

interface Actor {
  id: string;
  rig: Rig;
  label: CSS2DObject;
  tag: HTMLButtonElement;
  shortEl: HTMLElement;
  fullEl: HTMLElement;
  short: string;
  full: string;
  x: number;
  y: number;
  z: number;
  /** Last nav node this bot stood on or passed. Routes start here. */
  lastNode: string;
  posKey: string;
  waypoints: Waypoint[];
  goal: GoalPose;
  facing: number;
  appliedFacing: number;
  appliedPose: string;
  carryOn: boolean;
  drop: number;
  detail: string;
}

function shortName(name: string): string {
  const chars = [...name];
  if (chars.length <= 14) return name;
  return `${chars.slice(0, 13).join("")}…`;
}

function levelOf(y: number): Level {
  return y > 1.5 ? 1 : 0;
}

export function createOffice(container: HTMLElement, plan: OfficePlan): OfficeView {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.domElement.className = "gl";
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = skyTexture();
  scene.fog = new Fog(0xdfeaf0, 34, 70);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const camera = new PerspectiveCamera(36, 1, 0.1, 120);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = true;
  controls.minDistance = 4;
  controls.maxDistance = 60;
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.minPolarAngle = 0.2;
  controls.zoomSpeed = 0.75;
  controls.rotateSpeed = 0.65;

  const labels = new CSS2DRenderer();
  labels.domElement.className = "labels";
  container.appendChild(labels.domElement);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new Vector2(1, 1), 0.08, 0.3, 0.96);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const hemi = new HemisphereLight(0xe6f1ff, 0x8a9a6a, 1.15);
  // Afternoon sun from the front-left: soft shadows across the garden and rooms.
  const sun = new DirectionalLight(0xfff0dc, 2.4);
  sun.position.set(-9, 18, 12);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.left = -13;
  sun.shadow.camera.right = 13;
  sun.shadow.camera.top = 13;
  sun.shadow.camera.bottom = -13;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 50;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  const fill = new DirectionalLight(0xdfe8f0, 0.45);
  fill.position.set(10, 8, 6);
  scene.add(hemi, sun, sun.target, fill);

  const pal = createPalette(renderer);

  const usage = makeScreen(renderer, 2048, 1024);
  const map = makeScreen(renderer, 1024, 640);
  const lead = makeScreen(renderer, 1024, 660);
  const house = buildHouse(renderer, pal, plan, {
    usage: usage.tex,
    map: map.tex,
    lead: lead.tex,
    idle: pal.monitorMap,
  });
  scene.add(house.levels[0], house.levels[1], house.outdoor);
  // Static meshes are baked per storey so a whole floor can be hidden at once.
  mergeStatic(house.levels[0]);
  mergeStatic(house.levels[1]);
  mergeStatic(house.outdoor);

  const petals = makePetals();
  scene.add(petals.points);

  let usageSnap: UsageSnapshot | null = null;
  let events: FeedEvent[] = [];
  let usageKey = "";
  const leadId = plan.zones.find((zone) => zone.kind === "lead")?.id ?? null;

  const actors = new Map<string, Actor>();
  let director: () => VisualBot[] = () => [];
  let floorView: FloorView = "auto";
  let shownLevel: Level | null = null;
  const floorListeners: Array<(level: Level) => void> = [];
  let interacting = false;
  let userMoved = false;
  controls.addEventListener("start", () => {
    interacting = true;
    userMoved = true;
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

  // Default framing per storey. Until the user takes the camera, it glides to the storey on show.
  const framing = { narrow: false, lift: 0 };
  const camGoal = new Vector3();
  const targetGoal = new Vector3();

  function frameGoal() {
    const lift = framing.lift;
    if (framing.narrow) camGoal.set(5.5, 21 + lift, 14);
    else camGoal.set(7.5, 19 + lift, 13.5);
    targetGoal.set(0.2, 1.2 + lift, -0.3);
  }

  function glideCamera(dt: number) {
    if (userMoved) return;
    const k = Math.min(1, dt * 3);
    if (camera.position.distanceToSquared(camGoal) < 1e-6 && controls.target.distanceToSquared(targetGoal) < 1e-6) return;
    camera.position.lerp(camGoal, k);
    controls.target.lerp(targetGoal, k);
    controls.update();
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    framing.narrow = w < 760;
    camera.aspect = w / Math.max(h, 1);
    if (!userMoved) {
      camera.fov = framing.narrow ? 58 : 34;
      frameGoal();
      camera.position.copy(camGoal);
      controls.target.copy(targetGoal);
      controls.update();
    }
    camera.updateProjectionMatrix();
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
    const { ctx, canvas } = usage;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#1a1d26";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#9aa3b5";
    ctx.font = "600 72px 'Noto Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Weekly usage left", w / 2, 180);
    if (!usageSnap) {
      ctx.fillStyle = "#e8e4f0";
      ctx.font = "600 150px 'Noto Sans', sans-serif";
      ctx.fillText("No data yet", w / 2, 520);
    } else {
      ctx.fillStyle = "#f1edf6";
      ctx.font = "600 210px 'Noto Sans', sans-serif";
      ctx.fillText(`${usageSnap.percentLeft}%`, w / 2, 430);
      const barW = 1400;
      const barX = (w - barW) / 2;
      ctx.fillStyle = "#2c3140";
      ctx.fillRect(barX, 620, barW, 36);
      ctx.fillStyle = "#e48aa2";
      ctx.fillRect(barX, 620, (barW * Math.max(0, Math.min(100, usageSnap.percentLeft))) / 100, 36);
      const when = new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      }).format(new Date(usageSnap.resetsAt));
      ctx.fillStyle = "#c9cede";
      ctx.font = "500 64px 'Noto Sans', sans-serif";
      ctx.fillText(`Resets ${when}`, w / 2, 780);
      if (usageSnap.note) {
        ctx.font = "400 48px 'Noto Sans', sans-serif";
        ctx.fillStyle = "#a3a9b9";
        ctx.fillText(usageSnap.note, w / 2, 880);
      }
    }
    usage.tex.needsUpdate = true;
    document.documentElement.dataset.usage = usageSnap ? String(usageSnap.percentLeft) : "none";
  }

  function drawMap() {
    const { ctx, canvas } = map;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#f3eee4";
    ctx.fillRect(0, 0, w, h);
    const lons = MONGOLIA.map((p) => p[0]);
    const lats = MONGOLIA.map((p) => p[1]);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const project = (lon: number, lat: number): [number, number] => [
      110 + ((lon - minLon) / (maxLon - minLon)) * (w - 220),
      110 + ((maxLat - lat) / (maxLat - minLat)) * (h - 220),
    ];
    ctx.beginPath();
    MONGOLIA.forEach(([lon, lat], index) => {
      const [x, y] = project(lon, lat);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "#b9cfe0";
    ctx.fill();
    ctx.strokeStyle = "#4b6378";
    ctx.lineWidth = 5;
    ctx.stroke();
    const [dx, dy] = project(106.9, 47.9);
    if (!reduceMotion) {
      const ring = ((performance.now() / 18) % 70) + 8;
      ctx.beginPath();
      ctx.arc(dx, dy, ring, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(200, 80, 110, ${0.5 * (1 - ring / 78)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = "#c84f6e";
    ctx.beginPath();
    ctx.arc(dx, dy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3d3a36";
    ctx.font = "600 40px 'Noto Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Улаанбаатар", dx + 22, dy + 8);
    map.tex.needsUpdate = true;
  }

  /** TOWA's laptop: an editor that scrolls while she types, her status line, and the latest feed lines. */
  function drawLead(now: number) {
    const { ctx, canvas } = lead;
    const w = canvas.width;
    const h = canvas.height;
    const actor = leadId ? actors.get(leadId) : undefined;
    ctx.fillStyle = "#1d1f2b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2a2d3d";
    ctx.fillRect(0, 0, w, 54);
    for (const [i, c] of ["#ff8a9e", "#f5c26b", "#8fd19e"].entries()) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(30 + i * 30, 27, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#c9cbe0";
    ctx.font = "600 30px 'Noto Sans', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("towa — queue.ts", 130, 28);

    const typing = actor && actor.goal === "work" && actor.waypoints.length === 0;
    const activity = typing && !reduceMotion ? workActivity(now / 1000, actor.rig.phase) : "type";
    const scroll = typing && activity === "type" && !reduceMotion ? now / 900 : 0;
    const first = Math.floor(scroll);
    ctx.font = "400 28px 'Noto Sans', sans-serif";
    const colors = ["#9ab8ff", "#e6c07b", "#c3e88d", "#d7d9ea", "#f78c9f"];
    const rand = seeded(7);
    for (let i = 0; i < 10; i++) {
      const n = first + i;
      const line = CODE[n % CODE.length]!;
      const y = 92 + i * 38;
      ctx.fillStyle = "#5a5f7a";
      ctx.fillText(String((n % 99) + 1).padStart(2, " "), 22, y);
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]!;
      ctx.fillText(line, 80, y);
    }
    if (typing && !reduceMotion && Math.floor(now / 450) % 2 === 0) {
      ctx.fillStyle = "#f0f0ff";
      ctx.fillRect(80 + ((now / 60) % 380), 92 + 9 * 38 - 16, 14, 30);
    }
    ctx.fillStyle = "#2a2d3d";
    ctx.fillRect(0, h - 210, w, 210);
    ctx.fillStyle = "#ff9fb6";
    ctx.font = "600 30px 'Noto Sans', sans-serif";
    const status = actor?.detail || "idle";
    ctx.fillText([...`● ${status}`].slice(0, 54).join(""), 28, h - 176);
    ctx.font = "400 26px 'Noto Sans', sans-serif";
    ctx.fillStyle = "#b8bbd2";
    const lines = events.slice(0, 4).map((event) => [...`${event.bot}  ${event.state}  ${event.text}`].slice(0, 58).join(""));
    if (lines.length === 0) lines.push("awaiting status");
    lines.forEach((line, index) => ctx.fillText(line, 28, h - 128 + index * 36));
    lead.tex.needsUpdate = true;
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
      const posKey = `${visual.level}|${visual.x.toFixed(3)}|${visual.z.toFixed(3)}`;
      if (actor.posKey !== posKey) {
        actor.waypoints = route(actor.lastNode, visual.node, visual);
        actor.posKey = posKey;
      }
      actor.goal = visual.pose;
      actor.facing = visual.facing;
      actor.detail = visual.detail;
      if (actor.carryOn !== visual.carry) {
        actor.rig.carry.visible = visual.carry;
        actor.carryOn = visual.carry;
      }
      const goal = `${visual.level}:${visual.x.toFixed(2)},${visual.z.toFixed(2)}`;
      if (actor.tag.dataset.goal !== goal) actor.tag.dataset.goal = goal;
      if (actor.tag.dataset.pose !== visual.pose) actor.tag.dataset.pose = visual.pose;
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
    const rig = createBot(visual.color, visual.accessory, visual.id);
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
    label.position.set(0, 1.5, 0);
    label.center.set(0.5, 1);
    rig.group.add(label);
    const y = LEVEL_Y[visual.level];
    const drop = poseHeight(visual.pose);
    rig.group.position.set(visual.x, y + drop, visual.z);
    rig.group.rotation.y = visual.facing;
    scene.add(rig.group);
    applyPose(rig, visual.pose, 0, reduceMotion);
    return {
      id: visual.id,
      rig,
      label,
      tag,
      shortEl,
      fullEl,
      short: "",
      full: "",
      x: visual.x,
      y,
      z: visual.z,
      lastNode: visual.node,
      posKey: `${visual.level}|${visual.x.toFixed(3)}|${visual.z.toFixed(3)}`,
      waypoints: [],
      goal: visual.pose,
      facing: visual.facing,
      appliedFacing: visual.facing,
      appliedPose: visual.pose,
      carryOn: false,
      drop,
      detail: visual.detail,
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
        settleDrop(actor, poseHeight(actor.goal), dt);
        if (actor.goal === "work") {
          applyPose(actor.rig, "work", time, reduceMotion);
          actor.appliedPose = "work";
        } else if (actor.appliedPose !== actor.goal) {
          applyPose(actor.rig, actor.goal, 0, reduceMotion);
          actor.appliedPose = actor.goal;
        }
        markPosition(actor);
        continue;
      }
      const dx = wp.x - actor.x;
      const dy = wp.y - actor.y;
      const dz = wp.z - actor.z;
      const flat = Math.hypot(dx, dz);
      if (flat < 0.04 && Math.abs(dy) < 0.04) {
        actor.x = wp.x;
        actor.y = wp.y;
        actor.z = wp.z;
        if (wp.node) actor.lastNode = wp.node;
        actor.waypoints.shift();
        place(actor);
        if (actor.waypoints.length === 0) {
          actor.rig.group.rotation.y = actor.facing;
          actor.appliedFacing = actor.facing;
        }
        continue;
      }
      // Climbing is slower than walking on the flat.
      const speed = Math.abs(dy) > 0.05 ? 1.6 : 2.6;
      const dist = Math.hypot(flat, dy);
      const step = Math.min(dist, speed * dt);
      actor.x += (dx / dist) * step;
      actor.y += (dy / dist) * step;
      actor.z += (dz / dist) * step;
      if (flat > 0.001) actor.rig.group.rotation.y = Math.atan2(dx, dz);
      actor.appliedFacing = Number.NaN;
      actor.appliedPose = "walk";
      settleDrop(actor, 0, dt * 2);
      place(actor);
      applyPose(actor.rig, "walk", time, reduceMotion);
      markPosition(actor);
    }
  }

  function place(actor: Actor) {
    actor.rig.group.position.set(actor.x, actor.y + actor.drop, actor.z);
  }

  function markPosition(actor: Actor) {
    const here = `${levelOf(actor.y)}:${actor.x.toFixed(2)},${actor.z.toFixed(2)}`;
    if (actor.tag.dataset.xz !== here) actor.tag.dataset.xz = here;
  }

  function settleDrop(actor: Actor, target: number, dt: number) {
    if (actor.drop === target) return;
    if (Math.abs(actor.drop - target) < 0.0008) actor.drop = target;
    else actor.drop += (target - actor.drop) * Math.min(1, dt * 8);
    place(actor);
  }

  /** Shows the storey in view; bots upstairs vanish when only the ground floor is shown. */
  function applyFloor() {
    const leadActor = leadId ? actors.get(leadId) : undefined;
    const level: Level = floorView === "auto" ? (leadActor ? levelOf(leadActor.y) : 1) : floorView;
    if (level !== shownLevel) {
      shownLevel = level;
      house.levels[1].visible = level === 1;
      framing.lift = level === 1 ? 2.2 : 0;
      frameGoal();
      document.documentElement.dataset.floor = String(level);
      for (const listener of floorListeners) listener(level);
    }
    for (const actor of actors.values()) {
      const onStairs = actor.y > 0.2 && actor.y < LEVEL_Y[1] - 0.2;
      const own = levelOf(actor.y);
      const bodyVisible = level === 1 || own === 0 || onStairs;
      // Downstairs bots are under the upper floor when it is shown: hide their tags too.
      const tagVisible = bodyVisible && (own === level || onStairs);
      if (actor.rig.group.visible !== bodyVisible) actor.rig.group.visible = bodyVisible;
      if (actor.label.visible !== tagVisible) actor.label.visible = tagVisible;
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
    applyFloor();
    glideCamera(dt);
    lightScreens(house.screens, actors.values());
    if (!reduceMotion) petals.step(dt);
    screenAcc += dt;
    if (screenAcc > 0.12) {
      screenAcc = 0;
      drawLead(now);
      drawMap();
    }
    if (interacting) controls.update();
    labels.render(scene, camera);
    if (bloom) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  resize();
  drawUsage();
  drawMap();
  drawLead(performance.now());
  requestAnimationFrame(frame);
  window.addEventListener("resize", resize);

  return {
    plan,
    setDirector(next) {
      director = next;
    },
    setUsage(next) {
      const key = next ? `${next.percentLeft}|${next.resetsAt}|${next.note ?? ""}|${next.updatedAt}` : "";
      usageSnap = next;
      if (key !== usageKey) {
        usageKey = key;
        drawUsage();
      }
    },
    setEvents(next) {
      events = next;
    },
    setFloorView(view) {
      floorView = view;
    },
    onFloorChange(listener) {
      floorListeners.push(listener);
      if (shownLevel !== null) listener(shownLevel);
    },
    resize,
  };
}

/** A laptop glows while a bot is working in front of it; otherwise it is a dark glossy panel. */
function lightScreens(screens: StationScreen[], actors: Iterable<Actor>) {
  const working: Array<{ x: number; z: number; level: Level }> = [];
  for (const actor of actors) {
    if (actor.goal === "work" && actor.waypoints.length === 0) working.push({ x: actor.x, z: actor.z, level: levelOf(actor.y) });
  }
  for (const s of screens) {
    const on = working.some((p) => p.level === s.level && Math.abs(p.x - s.seat.x) < 0.3 && Math.abs(p.z - s.seat.z) < 0.3);
    const next = on ? 0.9 : 0;
    if (s.screen.emissiveIntensity !== next) s.screen.emissiveIntensity = next;
  }
}

function makeScreen(renderer: WebGLRenderer, w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: CanvasTexture } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("screen canvas unavailable");
  const tex = canvasTexture(canvas, renderer);
  tex.minFilter = LinearFilter;
  return { canvas, ctx, tex };
}

/** Cherry petals drifting down around the house. */
function makePetals(): { points: Points; step(dt: number): void } {
  const count = 260;
  const pos = new Float32Array(count * 3);
  const rand = seeded(0xb1055);
  const reset = (i: number, top: boolean) => {
    pos[i * 3] = (rand() - 0.5) * 22;
    pos[i * 3 + 1] = top ? 7 + rand() * 2 : rand() * 9;
    pos[i * 3 + 2] = (rand() - 0.5) * 22;
  };
  for (let i = 0; i < count; i++) reset(i, false);
  const geo = new BufferGeometry();
  const attr = new BufferAttribute(pos, 3);
  geo.setAttribute("position", attr);
  const points = new Points(geo, new PointsMaterial({ color: 0xf6b8c8, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
  points.frustumCulled = false;
  let t = 0;
  return {
    points,
    step(dt) {
      t += dt;
      for (let i = 0; i < count; i++) {
        pos[i * 3] = pos[i * 3]! + Math.sin(t * 0.8 + i) * 0.25 * dt + 0.18 * dt;
        pos[i * 3 + 1] = pos[i * 3 + 1]! - (0.35 + (i % 7) * 0.04) * dt;
        pos[i * 3 + 2] = pos[i * 3 + 2]! + Math.cos(t * 0.6 + i * 1.7) * 0.2 * dt;
        if (pos[i * 3 + 1]! < -0.1) reset(i, true);
      }
      attr.needsUpdate = true;
    },
  };
}
