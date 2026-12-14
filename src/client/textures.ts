import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type WebGLRenderer,
} from "three";
import { WORLD, type OfficePlan } from "./layout";

/** Deterministic PRNG so every visit paints the same floor. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(canvas: HTMLCanvasElement, renderer: WebGLRenderer, color = true): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("texture canvas unavailable");
  return { canvas, ctx };
}

/** A small tile of grey speckle, used as a repeating pattern to break up flat fills. */
function noisePattern(ctx: CanvasRenderingContext2D, seed: number, size: number, alpha: number): CanvasPattern {
  const { canvas, ctx: n } = makeCanvas(size, size);
  const img = n.createImageData(size, size);
  const rand = seeded(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand() < 0.5 ? 0 : 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.round(rand() * alpha * 255);
  }
  n.putImageData(img, 0, 0);
  const pattern = ctx.createPattern(canvas, "repeat");
  if (!pattern) throw new Error("pattern unavailable");
  return pattern;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) * (1 + amount));
  const g = clamp(((n >> 8) & 255) * (1 + amount));
  const b = clamp((n & 255) * (1 + amount));
  return `rgb(${r},${g},${b})`;
}

/* ------------------------------------------------------------------ */
/* Wood                                                                */
/* ------------------------------------------------------------------ */

export function woodTexture(renderer: WebGLRenderer, base: string, seed: number): CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 256);
  const rand = seeded(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 140; i++) {
    const y = rand() * 256;
    const amp = 2 + rand() * 6;
    const freq = 0.004 + rand() * 0.01;
    const phase = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() < 0.5 ? "rgba(40,22,10,0.12)" : "rgba(255,236,210,0.07)";
    ctx.lineWidth = 0.6 + rand() * 1.8;
    ctx.beginPath();
    for (let x = 0; x <= 1024; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = rand() * 1024;
    const y = rand() * 256;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10 + rand() * 12);
    g.addColorStop(0, "rgba(45,25,12,0.35)");
    g.addColorStop(1, "rgba(45,25,12,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 30, y - 30, 60, 60);
  }
  ctx.fillStyle = noisePattern(ctx, seed + 7, 128, 0.05);
  ctx.fillRect(0, 0, 1024, 256);
  const tex = canvasTexture(canvas, renderer);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  return tex;
}

/** Fine woven-fabric look for acoustic panels and upholstery. */
export function fabricTexture(renderer: WebGLRenderer, base: string, seed: number): CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = noisePattern(ctx, seed, 64, 0.12);
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(0,0,0,0.06)";
  for (let i = 0; i < 256; i += 3) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = canvasTexture(canvas, renderer);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/** What a desk monitor shows while its owner works: an editor-like layout. */
export function monitorTexture(renderer: WebGLRenderer): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 300);
  ctx.fillStyle = "#151a20";
  ctx.fillRect(0, 0, 512, 300);
  ctx.fillStyle = "#1d242c";
  ctx.fillRect(0, 0, 110, 300);
  ctx.fillStyle = "#26303a";
  ctx.fillRect(0, 0, 512, 22);
  const rand = seeded(0x5c4ee7);
  const colors = ["#7fa7c9", "#c9a46f", "#9cc49a", "#b9b3a8", "#8c97a3"];
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = "rgba(170,180,190,0.35)";
    ctx.fillRect(14, 36 + i * 14, 30 + rand() * 60, 5);
  }
  for (let i = 0; i < 17; i++) {
    let x = 128 + (i % 5 === 0 ? 0 : 18) + Math.floor(rand() * 2) * 18;
    const y = 38 + i * 15;
    const parts = 1 + Math.floor(rand() * 4);
    for (let p = 0; p < parts; p++) {
      const w = 20 + rand() * 90;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]!;
      ctx.fillRect(x, y, w, 6);
      x += w + 8;
      if (x > 490) break;
    }
  }
  return canvasTexture(canvas, renderer);
}

/* ------------------------------------------------------------------ */
/* Floor                                                               */
/* ------------------------------------------------------------------ */

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Material zones on the floor, in world metres. Rooms are fixed parts of the shell. */
export const FLOOR_ZONES = {
  corner: { x0: -14, z0: -10, x1: -3.15, z1: -2 },
  research: { x0: 3.35, z0: -10, x1: 14, z1: -2 },
  lounge: { x0: -14, z0: 4.6, x1: 3.35, z1: 10 },
  kitchen: { x0: 3.35, z0: 4.6, x1: 14, z1: 10 },
} satisfies Record<string, Rect>;

export function worldToCanvas(x: number, z: number, texW: number, texH: number): [number, number] {
  return [((x + WORLD.width / 2) / WORLD.width) * texW, ((z + WORLD.depth / 2) / WORLD.depth) * texH];
}

class FloorPainter {
  readonly ppm: number;
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly w: number,
    readonly h: number,
  ) {
    this.ppm = w / WORLD.width;
  }

  px(x: number, z: number): [number, number] {
    return worldToCanvas(x, z, this.w, this.h);
  }

  clip(rect: Rect, draw: (x0: number, y0: number, x1: number, y1: number) => void) {
    const [x0, y0] = this.px(rect.x0, rect.z0);
    const [x1, y1] = this.px(rect.x1, rect.z1);
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(x0, y0, x1 - x0, y1 - y0);
    this.ctx.clip();
    draw(x0, y0, x1, y1);
    this.ctx.restore();
  }
}

/** Open-office carpet tiles, laid quarter-turn so neighbours catch light differently. */
function paintCarpetTiles(p: FloorPainter, rect: Rect, rand: () => number) {
  const { ctx } = p;
  p.clip(rect, (x0, y0, x1, y1) => {
    const tile = 0.6 * p.ppm;
    const ox = p.px(-14, -10);
    for (let y = ox[1]; y < y1; y += tile) {
      for (let x = ox[0]; x < x1; x += tile) {
        if (x + tile < x0 || y + tile < y0) continue;
        const ix = Math.round((x - ox[0]) / tile);
        const iy = Math.round((y - ox[1]) / tile);
        const turn = (ix + iy) % 2 === 0;
        ctx.fillStyle = shade("#5e5f5d", (turn ? 0.006 : -0.006) + (rand() - 0.5) * 0.02);
        ctx.fillRect(x, y, tile, tile);
        ctx.strokeStyle = "rgba(0,0,0,0.035)";
        ctx.lineWidth = 1;
        const step = 4;
        ctx.beginPath();
        for (let s = step; s < tile; s += step) {
          if (turn) {
            ctx.moveTo(x + s, y);
            ctx.lineTo(x + s, y + tile);
          } else {
            ctx.moveTo(x, y + s);
            ctx.lineTo(x + tile, y + s);
          }
        }
        ctx.stroke();
        ctx.strokeStyle = "rgba(0,0,0,0.07)";
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }
    ctx.fillStyle = noisePattern(ctx, 11, 128, 0.09);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  });
}

/** Broadloom wool carpet for the lead's glass office, with a rug under the desk. */
function paintBroadloom(p: FloorPainter, rect: Rect) {
  const { ctx } = p;
  p.clip(rect, (x0, y0, x1, y1) => {
    ctx.fillStyle = "#4a4540";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = noisePattern(ctx, 23, 96, 0.12);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    const [rx0, ry0] = p.px(-10.6, -9.35);
    const [rx1, ry1] = p.px(-6.6, -6.25);
    ctx.fillStyle = "#6e6355";
    ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    ctx.strokeStyle = "#544a40";
    ctx.lineWidth = 0.12 * p.ppm;
    ctx.strokeRect(rx0 + 0.18 * p.ppm, ry0 + 0.18 * p.ppm, rx1 - rx0 - 0.36 * p.ppm, ry1 - ry0 - 0.36 * p.ppm);
    ctx.fillStyle = noisePattern(ctx, 29, 64, 0.1);
    ctx.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
  });
}

/** Polished concrete with soft mottling and saw-cut joints. */
function paintConcrete(p: FloorPainter, rect: Rect, rand: () => number) {
  const { ctx } = p;
  p.clip(rect, (x0, y0, x1, y1) => {
    ctx.fillStyle = "#8b8881";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let i = 0; i < 90; i++) {
      const x = x0 + rand() * (x1 - x0);
      const y = y0 + rand() * (y1 - y0);
      const r = (0.4 + rand() * 1.4) * p.ppm;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const dark = rand() < 0.5;
      g.addColorStop(0, dark ? "rgba(60,55,50,0.10)" : "rgba(255,250,240,0.07)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.fillStyle = noisePattern(ctx, 31, 128, 0.07);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = "rgba(40,36,32,0.35)";
    ctx.lineWidth = 1.5;
    for (let x = rect.x0 + 2.65; x < rect.x1; x += 2.65) {
      const [cx] = p.px(x, 0);
      ctx.beginPath();
      ctx.moveTo(cx, y0);
      ctx.lineTo(cx, y1);
      ctx.stroke();
    }
    for (let z = rect.z0 + 2.65; z < rect.z1; z += 2.65) {
      const [, cy] = p.px(0, z);
      ctx.beginPath();
      ctx.moveTo(x0, cy);
      ctx.lineTo(x1, cy);
      ctx.stroke();
    }
  });
}

/** Oak plank floor: staggered boards with per-board tone and grain. */
function paintOak(p: FloorPainter, rect: Rect, rand: () => number) {
  const { ctx } = p;
  p.clip(rect, (x0, y0, x1, y1) => {
    const board = 0.19 * p.ppm;
    for (let y = y0; y < y1; y += board) {
      let x = x0 - rand() * 2 * p.ppm;
      while (x < x1) {
        const len = (1.1 + rand() * 1.3) * p.ppm;
        ctx.fillStyle = shade("#8a6a4a", (rand() - 0.5) * 0.22);
        ctx.fillRect(x, y, len, board);
        ctx.strokeStyle = "rgba(50,30,15,0.10)";
        ctx.lineWidth = 1;
        for (let g = 0; g < 4; g++) {
          const gy = y + rand() * board;
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.bezierCurveTo(x + len * 0.3, gy + (rand() - 0.5) * 4, x + len * 0.7, gy + (rand() - 0.5) * 4, x + len, gy);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(30,18,8,0.45)";
        ctx.fillRect(x, y, 1.5, board);
        x += len;
      }
      ctx.fillStyle = "rgba(30,18,8,0.35)";
      ctx.fillRect(x0, y, x1 - x0, 1.2);
    }
    ctx.fillStyle = noisePattern(ctx, 41, 96, 0.05);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  });
}

/** Round woven rug in the lounge. The roughness pass reads the same shape. */
const LOUNGE_RUG = { x: -7.25, z: 7.75, rx: 3.55, rz: 1.95 };

function paintLoungeRug(p: FloorPainter) {
  const { ctx } = p;
  const [cx, cy] = p.px(LOUNGE_RUG.x, LOUNGE_RUG.z);
  const rx = LOUNGE_RUG.rx * p.ppm;
  const ry = LOUNGE_RUG.rz * p.ppm;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#7d6a58";
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  for (let i = 1; i <= 3; i++) {
    ctx.strokeStyle = i % 2 ? "rgba(52,44,38,0.55)" : "rgba(220,205,180,0.25)";
    ctx.lineWidth = 0.06 * p.ppm;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - i * 0.22 * p.ppm, ry - i * 0.22 * p.ppm, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = noisePattern(ctx, 53, 64, 0.14);
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();
}

/** Large-format porcelain tiles in the kitchen. */
function paintTiles(p: FloorPainter, rect: Rect, rand: () => number) {
  const { ctx } = p;
  p.clip(rect, (x0, y0, x1, y1) => {
    const tile = 0.6 * p.ppm;
    for (let y = y0; y < y1; y += tile) {
      for (let x = x0; x < x1; x += tile) {
        ctx.fillStyle = shade("#a39f97", (rand() - 0.5) * 0.05);
        ctx.fillRect(x, y, tile, tile);
      }
    }
    ctx.fillStyle = noisePattern(ctx, 61, 128, 0.05);
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = "rgba(70,66,60,0.55)";
    ctx.lineWidth = 2;
    for (let x = x0; x < x1; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
    for (let y = y0; y < y1; y += tile) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }
  });
}

function paintLabels(p: FloorPainter, plan: OfficePlan) {
  const { ctx } = p;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const zone of plan.zones) {
    if (!zone.label || !zone.labelAt) continue;
    const [cx, cy] = p.px(zone.labelAt.x, zone.labelAt.z);
    const maxPx = (Math.min(zone.x1 - zone.x0, 12) / WORLD.width) * p.w * 0.82;
    let size = 168;
    ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    while (size > 48 && ctx.measureText(zone.label).width > maxPx) {
      size -= 4;
      ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    }
    ctx.fillStyle = "rgba(18, 14, 10, 0.32)";
    ctx.fillText(zone.label, cx + Math.max(2, size * 0.015), cy + Math.max(2, size * 0.015));
    ctx.fillStyle = "#e9e2d6";
    ctx.fillText(zone.label, cx, cy);
  }
}

/** Threshold strips where two floor finishes meet. */
function paintThresholds(p: FloorPainter) {
  const { ctx } = p;
  ctx.fillStyle = "#3a3733";
  const strip = (x0: number, z0: number, x1: number, z1: number) => {
    const [a, b] = p.px(x0, z0);
    const [c, d] = p.px(x1, z1);
    ctx.fillRect(a, b, Math.max(2, c - a), Math.max(2, d - b));
  };
  strip(-14, 4.585, 14, 4.615);
}

/** Paints roughness: carpet matte, wood satin, concrete and tile with some sheen. */
function paintRoughness(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const p = new FloorPainter(ctx, w, h);
  const fill = (rect: Rect, v: number) => {
    const [x0, y0] = p.px(rect.x0, rect.z0);
    const [x1, y1] = p.px(rect.x1, rect.z1);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  ctx.fillStyle = "rgb(250,250,250)";
  ctx.fillRect(0, 0, w, h);
  fill(FLOOR_ZONES.research, 120);
  fill(FLOOR_ZONES.lounge, 150);
  fill(FLOOR_ZONES.kitchen, 95);
  const [cx, cy] = p.px(LOUNGE_RUG.x, LOUNGE_RUG.z);
  ctx.fillStyle = "rgb(250,250,250)";
  ctx.beginPath();
  ctx.ellipse(cx, cy, LOUNGE_RUG.rx * p.ppm, LOUNGE_RUG.rz * p.ppm, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function floorTextures(renderer: WebGLRenderer, plan: OfficePlan): { map: CanvasTexture; roughness: CanvasTexture } {
  const max = renderer.capabilities.maxTextureSize || 4096;
  const texW = Math.min(4096, max);
  const texH = Math.max(2, Math.round(texW * (WORLD.depth / WORLD.width)));
  const { canvas, ctx } = makeCanvas(texW, texH);
  const p = new FloorPainter(ctx, texW, texH);
  const rand = seeded(0xc0ffee);

  paintCarpetTiles(p, { x0: -14, z0: -10, x1: 14, z1: 10 }, rand);
  paintBroadloom(p, FLOOR_ZONES.corner);
  paintConcrete(p, FLOOR_ZONES.research, rand);
  paintOak(p, FLOOR_ZONES.lounge, rand);
  paintLoungeRug(p);
  paintTiles(p, FLOOR_ZONES.kitchen, rand);
  paintThresholds(p);
  paintLabels(p, plan);

  const rough = makeCanvas(1024, Math.max(2, Math.round(1024 * (WORLD.depth / WORLD.width))));
  paintRoughness(rough.ctx, rough.canvas.width, rough.canvas.height);

  return { map: canvasTexture(canvas, renderer), roughness: canvasTexture(rough.canvas, renderer, false) };
}
