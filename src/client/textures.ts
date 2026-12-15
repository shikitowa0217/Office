import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type WebGLRenderer,
} from "three";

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
/* House surfaces (repeating, one texture tile per `metres`)           */
/* ------------------------------------------------------------------ */

function repeating(tex: CanvasTexture): CanvasTexture {
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  return tex;
}

/** Light oak planks, 2 m square tile: staggered boards with per-board tone and grain. */
export function plankTexture(renderer: WebGLRenderer, base: string, seed: number): CanvasTexture {
  const size = 1024;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seeded(seed);
  const ppm = size / 2;
  const board = 0.16 * ppm;
  for (let row = 0; row * board < size; row++) {
    const y = row * board;
    let x = -rand() * 1.2 * ppm;
    while (x < size) {
      const len = (0.9 + rand() * 0.9) * ppm;
      const tone = shade(base, (rand() - 0.5) * 0.16);
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, len, board);
      if (x + len > size) {
        ctx.fillRect(x - size, y, len, board);
      }
      ctx.strokeStyle = "rgba(90,60,30,0.10)";
      ctx.lineWidth = 1;
      for (let g = 0; g < 4; g++) {
        const gy = y + rand() * board;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + len * 0.3, gy + (rand() - 0.5) * 4, x + len * 0.7, gy + (rand() - 0.5) * 4, x + len, gy);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(60,38,18,0.35)";
      ctx.fillRect(((x % size) + size) % size, y, 1.5, board);
      x += len;
    }
    ctx.fillStyle = "rgba(60,38,18,0.28)";
    ctx.fillRect(0, y, size, 1.2);
  }
  ctx.fillStyle = noisePattern(ctx, seed + 3, 96, 0.04);
  ctx.fillRect(0, 0, size, size);
  return repeating(canvasTexture(canvas, renderer));
}

/** Square tiles with grout, `tiles` per texture tile. */
export function tileTexture(renderer: WebGLRenderer, base: string, grout: string, tiles: number, seed: number): CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seeded(seed);
  const t = size / tiles;
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = shade(base, (rand() - 0.5) * 0.05);
      ctx.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
    }
  }
  ctx.fillStyle = noisePattern(ctx, seed + 5, 128, 0.04);
  ctx.fillRect(0, 0, size, size);
  return repeating(canvasTexture(canvas, renderer));
}

/** Lawn: mottled greens with short blades, 4 m tile. */
export function grassTexture(renderer: WebGLRenderer): CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = seeded(0x9a55);
  ctx.fillStyle = "#7fae5a";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() < 0.5 ? "rgba(70,120,50,0.10)" : "rgba(170,205,110,0.09)";
    g.addColorStop(0, tone);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) ctx.fillRect(x - r + ox, y - r + oy, r * 2, r * 2);
  }
  for (let i = 0; i < 5000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.strokeStyle = rand() < 0.5 ? "rgba(60,105,40,0.35)" : "rgba(190,220,140,0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - 3 - rand() * 4);
    ctx.stroke();
  }
  return repeating(canvasTexture(canvas, renderer));
}

/** Woven rug with a border; the department name is lettered across it. */
export function rugTexture(renderer: WebGLRenderer, w: number, d: number, base: string, edge: string, label: string | null): CanvasTexture {
  const ppm = 256;
  const cw = Math.round(w * ppm);
  const ch = Math.round(d * ppm);
  const { canvas, ctx } = makeCanvas(cw, ch);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.07 * ppm;
  ctx.strokeRect(0.12 * ppm, 0.12 * ppm, cw - 0.24 * ppm, ch - 0.24 * ppm);
  ctx.lineWidth = 0.02 * ppm;
  ctx.strokeRect(0.24 * ppm, 0.24 * ppm, cw - 0.48 * ppm, ch - 0.48 * ppm);
  ctx.fillStyle = noisePattern(ctx, 71, 64, 0.12);
  ctx.fillRect(0, 0, cw, ch);
  if (label) {
    const maxW = cw - 0.7 * ppm;
    let size = Math.round(ch * 0.32);
    ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    while (size > 24 && ctx.measureText(label).width > maxW) {
      size -= 4;
      ctx.font = `600 ${size}px "Noto Sans", sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(40, 28, 24, 0.25)";
    ctx.fillText(label, cw / 2 + 3, ch / 2 + 3);
    ctx.fillStyle = edge;
    ctx.fillText(label, cw / 2, ch / 2);
  }
  return canvasTexture(canvas, renderer);
}

/** Sky gradient used as the scene background. */
export function skyTexture(): CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#8fc3ea");
  g.addColorStop(0.55, "#cfe5f4");
  g.addColorStop(1, "#f6efe6");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** An original poster for TOWA's room: dusk sky, sakura branch, her name in big letters. */
export function posterTexture(renderer: WebGLRenderer): CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 720);
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#f7c6cf");
  sky.addColorStop(0.6, "#b9c9ef");
  sky.addColorStop(1, "#6f7fb8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 720);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(360, 210, 90, 0, Math.PI * 2);
  ctx.fill();
  // Branch with blossoms across the top.
  ctx.strokeStyle = "#5a3b34";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-10, 80);
  ctx.bezierCurveTo(120, 120, 220, 60, 330, 110);
  ctx.stroke();
  const rand = seeded(0x5a6);
  for (let i = 0; i < 26; i++) {
    const x = rand() * 340;
    const y = 50 + rand() * 110;
    ctx.fillStyle = rand() < 0.5 ? "#ffd3dd" : "#ff9fb6";
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A simple figure: dark bob haircut, looking at the moon.
  ctx.fillStyle = "#2c2c2c";
  ctx.fillRect(190, 420, 130, 200);
  ctx.beginPath();
  ctx.ellipse(255, 375, 78, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f3d9c9";
  ctx.beginPath();
  ctx.ellipse(262, 390, 50, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2c2c2c";
  ctx.fillRect(205, 335, 112, 34);
  ctx.fillStyle = "#3b4c8a";
  ctx.fillRect(236, 388, 14, 18);
  ctx.fillRect(276, 388, 14, 18);
  ctx.fillStyle = "#ffffff";
  ctx.font = '700 120px "Noto Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("TOWA", 256, 700);
  return canvasTexture(canvas, renderer);
}
