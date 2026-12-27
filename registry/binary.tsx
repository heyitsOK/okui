"use client";

import { useEffect, useRef } from "react";

export type BinaryProps = {
  scene?: "helix" | "drift" | "inward" | "warning";
  accent?: string;
  surface?: "dark" | "light";
  glyphs?: "shaded" | "digits";
  scale?: number;
  animate?: boolean;
  surge?: boolean;
  topFade?: number;
  contentWidth?: number;
  className?: string;
};

// Give the positioned parent a height and match surface to its background.
export function Binary({
  scene = "helix",
  accent,
  surface = "dark",
  glyphs = "shaded",
  scale = 1,
  animate = true,
  surge = false,
  topFade = 0,
  contentWidth = 1760,
  className = "",
}: BinaryProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = useRef<ReturnType<typeof palettes> | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    colors.current = palettes(surface === "dark", accent);
    redraw.current?.();
  }, [surface, accent]);
  const elapsed = useRef(0);
  const surging = useRef(surge);
  useEffect(() => {
    surging.current = surge;
  }, [surge]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let grid: Scene | undefined;
    let visible = false;
    let frame = 0;
    let last = 0;
    let speed = 1;

    const paint = () => {
      if (!visible || !grid || !colors.current) return;
      const { helix, warning, waves } = colors.current;
      const { cssWidth, cssHeight, cell } = grid;
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${scene === "warning" ? 700 : 600} ${cell}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      const t = elapsed.current;
      if (scene === "helix") paintHelix(ctx, grid, helix, t);
      else if (scene === "warning") paintWarning(ctx, grid, warning, t);
      else if (scene === "inward")
        paintInward(ctx, grid, waves, t, contentWidth);
      else paintDrift(ctx, grid, waves, t, contentWidth, topFade);
    };
    function tick(now: number) {
      if (now - last >= (speed > 1.25 ? 0 : 40)) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const target = scene === "inward" && surging.current ? SURGE_SPEED : 1;
        speed += (target - speed) * (1 - Math.exp(-dt / SURGE_TAU));
        elapsed.current += dt * speed;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      if (!visible || !grid) return;
      paint();
      if (animate && !motion.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    const resize = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        if (width < 1 || height < 1) grid = undefined;
        else {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          grid = buildScene(width, height, scene, scale, glyphs);
        }
        refresh();
      },
    );
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    redraw.current = paint;
    visibility.observe(canvas);
    resize.observe(canvas);
    motion.addEventListener("change", refresh);
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = null;
      resize.disconnect();
      visibility.disconnect();
      motion.removeEventListener("change", refresh);
    };
  }, [scene, glyphs, scale, animate, topFade, contentWidth]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
}
/** Dense → sparse glyph ramps for light/dark readability beyond color alone. */
const SHADE_CHARS = [
  ["#", "@", "%", "8"], // darkest / recessed
  ["0", "0", "1", "#"],
  ["0", "1", "1", "+"],
  ["1", "+", "+", "-"],
  ["+", "-", ":", "."], // brightest / lit
] as const;

/**
 * Pick a symbol from the shade ramp.
 * `tone` 0 = dark, 1 = light; `salt` picks among options in the band.
 */
function charForTone(tone: number, salt: number): string {
  const t = Math.min(1, Math.max(0, tone));
  const band = Math.min(
    SHADE_CHARS.length - 1,
    Math.floor(t * SHADE_CHARS.length * 0.999),
  );
  const options = SHADE_CHARS[band]!;
  return options[((salt % options.length) + options.length) % options.length]!;
}
type Rgb = readonly [number, number, number];

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(v: number) {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
}

function mixRgb(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Keep the original scene palettes until a custom accent is supplied.
function palettes(dark: boolean, accent?: string) {
  const helix = dark ? DARK_HELIX : LIGHT_HELIX;
  const warning = dark ? DARK_WARNING : LIGHT_WARNING;
  const waves = dark ? DARK_PALETTE : LIGHT_PALETTE;
  if (!accent || !/^#[a-f0-9]{6}$/i.test(accent))
    return { helix, warning, waves };

  const hex = parseInt(accent.slice(1), 16);
  const ink: Rgb = [hex >> 16, (hex >> 8) & 255, hex & 255];
  const contrast: Rgb = dark ? [255, 255, 255] : [0, 0, 0];
  const background: Rgb = dark ? [0, 0, 0] : [255, 255, 255];
  const crest = mixRgb(ink, contrast, dark ? 0.5 : 0.32);
  const trough = mixRgb(ink, background, dark ? 0.48 : 0.7);
  return {
    helix: { ...helix, trough, crest },
    warning: {
      ...warning,
      deep: trough,
      mid: mixRgb(ink, contrast, 0.12),
      bright: mixRgb(ink, contrast, 0.25),
      crest,
    },
    waves: {
      ...waves,
      sheets: [
        { trough, crest },
        {
          trough: mixRgb(trough, background, 0.12),
          crest: mixRgb(crest, background, 0.18),
        },
      ],
    },
  };
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const u =
    len2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}

type Scene = {
  cssWidth: number;
  cssHeight: number;
  glyph: typeof charForTone;
  cell: number;
  cols: number;
  rows: number;
  /** Short side in px: features are sized against it so aspect never stretches them. */
  base: number;
  /** Per-cell glyph seed, stable across frames. */
  salt: Uint8Array;
};

function buildScene(
  cssWidth: number,
  cssHeight: number,
  scene: BinaryProps["scene"],
  scale: number,
  glyphs: BinaryProps["glyphs"],
): Scene {
  const size =
    scene === "inward"
      ? Math.max(
          9,
          Math.min(22, Math.round(Math.min(cssWidth / 78, cssHeight / 44))),
        )
      : scene === "drift"
        ? Math.max(9, Math.min(14, Math.round(cssWidth / 150)))
        : Math.max(10, Math.min(14, Math.round(cssWidth / 140)));
  const cell = Math.max(
    5,
    Math.round(size * (Number.isFinite(scale) ? scale : 1)),
  );
  const cols = Math.ceil(cssWidth / cell);
  const rows = Math.ceil(cssHeight / cell);
  const rand = mulberry32(
    scene === "helix"
      ? 0x444e4132
      : scene === "warning"
        ? 0x45525231
        : 0x57415645,
  );
  const salt = new Uint8Array(cols * rows);
  for (let i = 0; i < salt.length; i++) salt[i] = (rand() * 251) | 0;
  return {
    cssWidth,
    cssHeight,
    cell,
    cols,
    rows,
    base: Math.min(cssWidth, cssHeight),
    salt,
    glyph: glyphs === "digits" ? (_, seed) => String(seed & 1) : charForTone,
  };
}
type HelixPalette = {
  trough: Rgb;
  crest: Rgb;
  alphaScale: number;
  inkFringe: number;
  inkCrest: number;
};

const DARK_HELIX: HelixPalette = {
  trough: [30, 46, 138],
  crest: [148, 178, 255],
  alphaScale: 0.92,
  inkFringe: 0.72,
  inkCrest: 0.2,
};

const LIGHT_HELIX: HelixPalette = {
  trough: [70, 78, 255],
  crest: [46, 52, 254],
  alphaScale: 1.2,
  inkFringe: 0.42,
  inkCrest: 0.08,
};

const TURNS = 2.2;
/** Fewer twists on the upright strand, so the pitch opens up and fewer nodes sit in view. */
const VERTICAL_TURNS = 0.45;
const VERTICAL_RUNG_COUNT = 5;

/** Cap helix radius at the 1080p size so the strand doesn't fatten on tall screens. */
const REF_MIN_DIM = 1080;
/** Helix radius as a fraction of the shorter canvas side. */
const RADIUS_RATIO = 0.2;
/** Half-thickness of each helical band, in px — authored at 1080p. */
const STRAND_REACH = 52;
/** Half-thickness of a rotating base-pair rung, in px — authored at 1080p. */
const RUNG_REACH = 24;
const SAMPLES = 104;
const RUNG_COUNT = 22;
/** How much depth folds into the axis — makes each node orbit, not slide. */
const VIEW_TILT = 0.48;
type Sample = {
  along: number;
  across: number;
  depth: number;
};

type Rung = {
  aAlong: number;
  aAcross: number;
  bAlong: number;
  bAcross: number;
  depth: number;
};

type HelixView = {
  axisLen: number;
  dirX: number;
  dirY: number;
  startX: number;
  startY: number;
  strandA: Sample[];
  strandB: Sample[];
  rungs: Rung[];
};

function projectHelix(
  u: number,
  strand: 0 | 1,
  axisLen: number,
  radius: number,
  phase: number,
  turns: number,
): Sample {
  const theta = u * turns * TAU + phase + strand * Math.PI;
  const depth = Math.sin(theta);
  const persist = 1 + depth * 0.2;
  return {
    along: u * axisLen + depth * radius * VIEW_TILT,
    across: Math.cos(theta) * radius * persist,
    depth,
  };
}

function buildHelixView(w: number, h: number, phase: number): HelixView {
  const vertical = w < h;
  const startX = vertical ? w * 0.5 : w * -0.08;
  const startY = vertical ? h * 1.06 : h * 1.08;
  const endX = vertical ? w * 0.5 : w * 1.1;
  const endY = vertical ? h * -0.06 : h * -0.12;
  const axisX = endX - startX;
  const axisY = endY - startY;
  const axisLen = Math.hypot(axisX, axisY);
  const radius = Math.min(w, h, REF_MIN_DIM) * RADIUS_RATIO;
  const turns = vertical ? VERTICAL_TURNS : TURNS;
  const rungCount = vertical ? VERTICAL_RUNG_COUNT : RUNG_COUNT;
  const strandA: Sample[] = [];
  const strandB: Sample[] = [];

  for (let i = 0; i < SAMPLES; i++) {
    const u = lerp(-0.05, 1.05, i / (SAMPLES - 1));
    strandA.push(projectHelix(u, 0, axisLen, radius, phase, turns));
    strandB.push(projectHelix(u, 1, axisLen, radius, phase, turns));
  }

  const rungs: Rung[] = [];
  for (let i = 0; i < rungCount; i++) {
    const u = lerp(0.02, 0.98, i / (rungCount - 1));
    const a = projectHelix(u, 0, axisLen, radius, phase, turns);
    const b = projectHelix(u, 1, axisLen, radius, phase, turns);
    rungs.push({
      aAlong: a.along,
      aAcross: a.across,
      bAlong: b.along,
      bAcross: b.across,
      depth: Math.max(a.depth, b.depth),
    });
  }

  return {
    axisLen,
    dirX: axisX / axisLen,
    dirY: axisY / axisLen,
    startX,
    startY,
    strandA,
    strandB,
    rungs,
  };
}

function strandCoverage(
  along: number,
  across: number,
  samples: Sample[],
  axisLen: number,
): number {
  const i = Math.round(((along / axisLen + 0.05) / 1.1) * (SAMPLES - 1));
  const first = Math.max(0, i - 8);
  const last = Math.min(SAMPLES - 2, i + 8);
  let best = 0;

  for (let s = first; s <= last; s++) {
    const a = samples[s]!;
    const b = samples[s + 1]!;
    const near = clamp01(
      1 -
        distToSegment(along, across, a.along, a.across, b.along, b.across) /
          STRAND_REACH,
    );
    if (near <= 0) continue;
    const depth = (a.depth + b.depth) * 0.5;
    const front = 0.4 + 0.6 * ((depth + 1) * 0.5);
    best = Math.max(best, near * front);
  }

  return best;
}

/**
 * Coverage of a double helix whose nodes stay put along the axis and orbit
 * around it. Rungs are the segments between paired bases, so they turn with
 * the twist instead of sitting on the page.
 */
function helixNear(px: number, py: number, view: HelixView): number {
  const rx = px - view.startX;
  const ry = py - view.startY;
  const along = rx * view.dirX + ry * view.dirY;
  const across = rx * -view.dirY + ry * view.dirX;

  if (
    Math.abs(across) >
    Math.min(view.axisLen, REF_MIN_DIM) * RADIUS_RATIO * 1.2 + STRAND_REACH
  )
    return 0;
  const nearA = strandCoverage(along, across, view.strandA, view.axisLen);
  const nearB = strandCoverage(along, across, view.strandB, view.axisLen);
  let best = Math.max(nearA, nearB);

  for (const rung of view.rungs) {
    const midAlong = (rung.aAlong + rung.bAlong) * 0.5;
    if (Math.abs(along - midAlong) > STRAND_REACH * 3.2) continue;
    const near = clamp01(
      1 -
        distToSegment(
          along,
          across,
          rung.aAlong,
          rung.aAcross,
          rung.bAlong,
          rung.bAcross,
        ) /
          RUNG_REACH,
    );
    if (near <= 0) continue;
    const front = 0.48 + 0.52 * ((rung.depth + 1) * 0.5);
    best = Math.max(best, near * front * 0.9);
  }

  return best;
}

function paintHelix(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  palette: HelixPalette,
  t: number,
) {
  const { cssWidth: w, cssHeight: h, cell, cols, rows, salt } = scene;
  const view = buildHelixView(w, h, t * 0.2);

  for (let c = 0; c < cols; c++) {
    const x = c * cell + cell * 0.5;
    for (let r = 0; r < rows; r++) {
      const y = r * cell + cell * 0.5;
      const near = helixNear(x, y, view);
      if (near <= 0.04) continue;

      const level = smoothstep(near);
      const alpha = palette.alphaScale * Math.pow(near, 0.7);
      if (alpha < 0.05) continue;

      const rgb = mixRgb(palette.trough, palette.crest, level);
      const ink = lerp(palette.inkFringe, palette.inkCrest, level);
      const i = c * rows + r;
      const churn = (t * 0.5 + salt[i]! * 0.11) | 0;
      ctx.fillStyle = `rgba(${rgb[0] | 0}, ${rgb[1] | 0}, ${rgb[2] | 0}, ${alpha})`;
      ctx.fillText(scene.glyph(ink, salt[i]! + churn), x, y);
    }
  }
}

type WarningPalette = {
  deep: Rgb;
  mid: Rgb;
  bright: Rgb;
  crest: Rgb;
  alphaScale: number;
};

const DARK_WARNING: WarningPalette = {
  deep: [90, 18, 28],
  mid: [210, 48, 58],
  bright: [255, 92, 78],
  crest: [255, 176, 150],
  alphaScale: 0.95,
};

const LIGHT_WARNING: WarningPalette = {
  deep: [150, 22, 32],
  mid: [188, 28, 38],
  bright: [210, 36, 42],
  crest: [120, 16, 24],
  alphaScale: 0.88,
};

function orient(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number,
) {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

function triangleSample(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const edge = Math.min(
    distToSegment(px, py, x0, y0, x1, y1),
    distToSegment(px, py, x1, y1, x2, y2),
    distToSegment(px, py, x2, y2, x0, y0),
  );
  const o0 = orient(x0, y0, x1, y1, px, py);
  const o1 = orient(x1, y1, x2, y2, px, py);
  const o2 = orient(x2, y2, x0, y0, px, py);
  const inside =
    (o0 >= 0 && o1 >= 0 && o2 >= 0) || (o0 <= 0 && o1 <= 0 && o2 <= 0);
  return { edge, inside };
}

function paintWarning(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  palette: WarningPalette,
  t: number,
) {
  const { cssWidth: w, cssHeight: h, cell, cols, rows, salt } = scene;
  const size = Math.min(w, h, 720) * 0.78;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const x0 = cx;
  const y0 = cy - size * 0.52;
  const x1 = cx - size * 0.56;
  const y1 = cy + size * 0.46;
  const x2 = cx + size * 0.56;
  const y2 = cy + size * 0.46;
  const stroke = size * 0.055;

  // A few tearing bands that slide and occasionally slam to full strength.
  const g1 = (Math.sin(t * 1.7) * 0.5 + 0.5) ** 6;
  const g2 = (Math.sin(t * 2.4 + 1.8) * 0.5 + 0.5) ** 8;
  const band1 = h * (0.28 + 0.08 * Math.sin(t * 0.7));
  const band2 = h * (0.62 + 0.06 * Math.cos(t * 0.9));
  const shift1 = (g1 > 0.35 ? 18 : 0) * Math.sin(t * 11);
  const shift2 = (g2 > 0.4 ? 26 : 0) * Math.cos(t * 14);

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const i = c * rows + r;
      const seed = salt[i]!;
      let px = c * cell + cell * 0.5;
      const py = r * cell + cell * 0.5;

      const near1 = Math.max(0, 1 - Math.abs(py - band1) / (cell * 1.6));
      const near2 = Math.max(0, 1 - Math.abs(py - band2) / (cell * 1.4));
      px += near1 * shift1 + near2 * shift2;

      const { edge, inside } = triangleSample(px, py, x0, y0, x1, y1, x2, y2);
      const rim = Math.max(0, 1 - edge / stroke);
      const interior = inside ? Math.max(0, 1 - edge / (size * 0.42)) : 0;
      const hollow = inside ? Math.min(1, edge / (size * 0.16)) : 0;

      let strength = rim * 0.95 + interior * hollow * 0.22;
      const scatter = ((seed * 17) % 100) / 100;
      if (!inside && edge > stroke && scatter > 0.86) {
        strength = Math.max(
          strength,
          (1 - Math.min(1, edge / (size * 0.55))) * 0.16,
        );
      }

      const tear = near1 * g1 + near2 * g2;
      strength *= 1 + tear * 0.85;
      if (tear > 0.55 && seed % 5 === 0) continue;

      if (strength < 0.06) continue;

      const flicker = 0.82 + 0.18 * Math.sin(t * 7.5 + seed);
      const tone = Math.min(1, rim * 0.35 + interior * 0.55 + tear * 0.35);
      let rgb: [number, number, number];
      if (tone > 0.7) {
        rgb = mixRgb(palette.bright, palette.crest, (tone - 0.7) / 0.3);
      } else if (tone > 0.35) {
        rgb = mixRgb(palette.mid, palette.bright, (tone - 0.35) / 0.35);
      } else {
        rgb = mixRgb(palette.deep, palette.mid, tone / 0.35);
      }

      const alpha = Math.min(1, strength * flicker * palette.alphaScale);
      const churn = (t * 2.4 + seed * 0.13 + tear * 8) | 0;
      ctx.fillStyle = `rgba(${rgb[0] | 0}, ${rgb[1] | 0}, ${rgb[2] | 0}, ${alpha})`;
      ctx.fillText(scene.glyph(1 - tone, seed + churn), px, py);
    }
  }
}

type SheetColour = {
  /** Colour at the faint outer lip of a wavefront. */
  trough: Rgb;
  /** Colour along its centre line, where the glyphs are densest. */
  crest: Rgb;
};

type Palette = {
  /** One entry per SHEETS entry. */
  sheets: SheetColour[];
  alphaScale: number;
  /**
   * Glyph density is the real value cue in an ASCII field — a dark colour drawn
   * with a sparse glyph still reads as pale, because most of the cell is
   * background. So the crest is carried by the ramp as much as by colour:
   * these are the ramp positions at the outer lip and at the centre line, and
   * the ramp runs dense → sparse, so `crest` sits *below* `fringe`.
   */
  inkFringe: number;
  inkCrest: number;
};

/** Against a near-black page, a crest reads as light spilling along the wave. */
const DARK_PALETTE: Palette = {
  sheets: [
    { trough: [30, 46, 138], crest: [148, 178, 255] },
    { trough: [26, 40, 122], crest: [108, 142, 238] },
  ],
  alphaScale: 0.92,
  inkFringe: 0.72,
  inkCrest: 0.2,
};

/**
 * Against a near-white page the cue has to flip: a crest is *ink*, dark and
 * dense, and a wave fades out by going pale and sparse until it melts into the
 * page. The fringe stays denser than the dark theme's, because a sparse glyph
 * reads as page white whatever colour it is drawn in.
 */
const LIGHT_PALETTE: Palette = {
  sheets: [
    { trough: [172, 186, 228], crest: [28, 44, 130] },
    { trough: [182, 194, 234], crest: [56, 76, 168] },
  ],
  alphaScale: 1.1,
  inkFringe: 0.58,
  inkCrest: 0.14,
};

function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0);
  const b = hash2(x0 + 1, y0);
  const c = hash2(x0, y0 + 1);
  const d = hash2(x0 + 1, y0 + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

/** Two octaves: enough to bend a wavefront without fraying its edge. */
function flowNoise(x: number, y: number): number {
  return (
    smoothNoise(x, y) * 0.64 + smoothNoise(x * 2.3 + 5.3, y * 2.3 + 1.7) * 0.36
  );
}

const TAU = Math.PI * 2;

/**
 * A slow rotational twist in the field. Displacing the sample point by the
 * perpendicular of its offset — rather than rotating it outright — keeps the
 * warp smooth where neighbouring vortices overlap, which is what turns
 * straight wavefronts into swirls instead of tearing them.
 */
type Vortex = {
  /** Centre of the drift orbit, in canvas-normalized coords. */
  x: number;
  y: number;
  /** The orbit itself, so a swirl never parks in one spot. */
  driftRadius: number;
  driftSpeed: number;
  driftPhase: number;
  /** Reach, in short-side units. */
  radius: number;
  /** Twist per unit of offset; the sign sets which way the swirl turns. */
  strength: number;
};

const VORTICES: Vortex[] = [
  {
    x: 0.2,
    y: 0.32,
    driftRadius: 0.1,
    driftSpeed: 0.02,
    driftPhase: 0.4,
    radius: 0.5,
    strength: 0.34,
  },
  {
    x: 0.72,
    y: 0.2,
    driftRadius: 0.12,
    driftSpeed: 0.015,
    driftPhase: 2.7,
    radius: 0.42,
    strength: -0.4,
  },
  {
    x: 0.55,
    y: 0.78,
    driftRadius: 0.11,
    driftSpeed: 0.024,
    driftPhase: 4.9,
    radius: 0.55,
    strength: 0.3,
  },
  {
    x: 1,
    y: 0.62,
    driftRadius: 0.09,
    driftSpeed: 0.018,
    driftPhase: 1.3,
    radius: 0.4,
    strength: -0.26,
  },
];

const VORTEX_COUNT = VORTICES.length;
const VORTEX_FALLOFF = Float64Array.from(
  VORTICES,
  (v) => 1 / (v.radius * v.radius),
);
const VORTEX_STRENGTH = Float64Array.from(VORTICES, (v) => v.strength);
/**
 * Frame-scratch for the drifting centres. Shared at module scope rather than
 * allocated per frame: `paintDrift` runs to completion synchronously, so even
 * two canvases never overlap in it.
 */
const vortexX = new Float64Array(VORTEX_COUNT);
const vortexY = new Float64Array(VORTEX_COUNT);

/**
 * One family of wavefronts. Two of them crossing at different scales is what
 * keeps the field from reading as a single set of parallel stripes.
 */
type Sheet = {
  /**
   * Wavefront spacing and heading in one: cycles per short-side unit along each
   * axis. The magnitude sets how many wavefronts fit on screen, the ratio sets
   * which way they run.
   */
  freqX: number;
  freqY: number;
  /** Noise sampling scale — the size of the bends put into a wavefront. */
  warpScale: number;
  /** Cycles the noise bends a wavefront by: the difference between a ripple and a swirl. */
  swell: number;
  /**
   * Cycles per second. A long wavelength turns a small phase rate into a lot of
   * travel, so this has to come down whenever the frequencies do for the drift
   * to stay at the same speed across the page.
   */
  speed: number;
  /**
   * Share of a period the wavefront occupies. Everything outside it is left
   * blank, which is what makes the field read as waves rather than as texture.
   */
  width: number;
  seed: number;
};

const SHEETS: Sheet[] = [
  {
    freqX: 1.22,
    freqY: 0.77,
    warpScale: 0.85,
    swell: 0.84,
    speed: 0.02,
    width: 0.18,
    seed: 0,
  },
  {
    freqX: -0.88,
    freqY: 1.62,
    warpScale: 1.43,
    swell: 0.59,
    speed: 0.028,
    width: 0.13,
    seed: 17.31,
  },
];

/**
 * One comb of semicircular crests. Each crest is a broad band; the empty run
 * before the next one is drawn at random, and always wider than nothing, so
 * the arcs stay nested and never meet. They share one inward speed, which
 * keeps that spacing as they move.
 */
type InwardPattern = {
  /** Crest centre within the repeating period, in short-side units. */
  crests: number[];
  period: number;
  /** Half-thickness of a crest. */
  halfWidth: number;
};

function buildInwardPattern(): InwardPattern {
  const rand = mulberry32(0x494e5744);
  // A wide ribbon — several cells either side of the centre line.
  const halfWidth = 0.064;
  const band = halfWidth * 2;
  const crests: number[] = [];
  let edge = 0;
  for (let i = 0; i < 8; i++) {
    // Empty space between this crest and the previous one. The range is wide
    // on purpose: some arcs sit close, others leave a long gap.
    const gap = 0.03 + rand() * 0.22;
    const center = edge + gap + halfWidth;
    crests.push(center);
    edge = center + halfWidth;
  }
  const tailGap = 0.03 + rand() * 0.22;
  return { crests, period: edge + tailGap, halfWidth: band / 2 };
}

const INWARD = buildInwardPattern();
/** Radial speed in short-side units per second, toward the spotlight. */
const INWARD_TRAVEL = 0.02;
/** Peak multiple of that speed while a step change is in flight. */
const SURGE_SPEED = 28;
/** Seconds the rate takes to ease toward a new target. */
const SURGE_TAU = 0.055;
/** Share of crest cells that actually draw a glyph. */
const INWARD_KEEP = 0.34;
/** Multiplier on crest alpha so the field sits back in the page. */
const INWARD_ALPHA = 0.95;
/**
 * The falloff holds through the beam, then reaches nothing at the far edge.
 * `start` is where it begins to drop; `end` is where it is gone.
 */
const INWARD_FADE_START = 0.3;
const INWARD_FADE_END = 1.02;
/**
 * Keep a soft opening for content at the top center.
 */
const SPOTLIGHT_HEIGHT = 0.42;
const SPOTLIGHT_REACH_X = 0.36;
const SPOTLIGHT_REACH_Y = 0.95;
const SPOTLIGHT_OVERSHOOT = 0.05;

/**
 * Large-scale gate on wave amplitude. Without it the sheets tile the canvas
 * edge to edge; with it they gather into drifting shoals with bare page between
 * them, and the emptiness becomes part of the composition.
 */
const ENVELOPE_SCALE = 3;
const ENVELOPE_FLOOR = 0.32;
const ENVELOPE_RANGE = 0.32;
const ENVELOPE_DRIFT = 0.006;

/** Clear space held either side of the content before the side fade starts. */
const SIDE_MARGIN = 220;
/** Distance the side fade takes to go from full strength to nothing. */
const SIDE_FADE = 300;

function inkCell(
  glyph: typeof charForTone,
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  sheet: number,
  best: number,
  fade: number,
  px: number,
  py: number,
  saltByte: number,
  t: number,
) {
  const colour = palette.sheets[sheet] ?? palette.sheets[0]!;
  const level = smoothstep(best);
  const rgb = mixRgb(colour.trough, colour.crest, level);
  const alpha = palette.alphaScale * Math.pow(best, 0.75) * fade;
  const ink = lerp(palette.inkFringe, palette.inkCrest, level);
  const churn = (t * 0.5 + saltByte * 0.11) | 0;
  ctx.fillStyle = `rgba(${rgb[0] | 0}, ${rgb[1] | 0}, ${rgb[2] | 0}, ${alpha})`;
  ctx.fillText(glyph(ink, saltByte + churn), px, py);
}

/**
 * Semicircular wavefronts centred just above the top edge — the same point the
 * spotlight beam spills from. One comb travels inward, so the arcs stay
 * parallel. They dissolve inside the spotlight cone, and the rest of the field
 * is gone past `INWARD_FADE_END`.
 */
function paintInward(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  palette: Palette,
  t: number,
  contentWidth: number,
) {
  const { cssWidth: w, cssHeight: h, cell, cols, rows, base, salt } = scene;
  const centreX = w * 0.5;
  // Same point the spotlight beam spills from, just above the top edge.
  const originY = -h * SPOTLIGHT_HEIGHT * SPOTLIGHT_OVERSHOOT;
  const beamRx = w * SPOTLIGHT_REACH_X;
  const beamRy = h * SPOTLIGHT_HEIGHT * SPOTLIGHT_REACH_Y;
  const plateau = contentWidth * 0.5 + SIDE_MARGIN;
  const { crests, period, halfWidth } = INWARD;
  // Keep arcs legible when a small canvas fits only a few rows per crest.
  const keep = Math.min(0.8, Math.max(INWARD_KEEP, (22 * cell) / base));

  for (let c = 0; c < cols; c++) {
    const px = c * cell + cell * 0.5;
    const sideFade =
      1 - smoothstep((Math.abs(px - centreX) - plateau) / SIDE_FADE);
    if (sideFade <= 0.02) continue;

    const dx = (px - centreX) / base;

    for (let r = 0; r < rows; r++) {
      const py = r * cell + cell * 0.5;
      const dy = (py - originY) / base;
      const radius = Math.hypot(dx, dy);
      const distFade =
        1 -
        smoothstep(
          (radius - INWARD_FADE_START) / (INWARD_FADE_END - INWARD_FADE_START),
        );
      // 0 in the bright core of the beam, 1 once the arc has cleared it.
      const beamReach = Math.hypot(
        (px - centreX) / beamRx,
        (py - originY) / beamRy,
      );
      const beamFade = smoothstep((beamReach - 0.55) / 0.7);
      // The cone is widest at the top, so the arms of an arc would otherwise
      // climb the sides of the beam. This clears that whole band.
      const spotlightFade = smoothstep((py / h - 0.05) / 0.4);
      const fade = sideFade * distFade * beamFade * spotlightFade;
      if (fade <= 0.02) continue;

      // Adding time maps a crest onto a smaller radius, so the comb closes
      // on the spotlight without the arcs sliding through each other.
      let u = (radius + t * INWARD_TRAVEL) % period;
      if (u < 0) u += period;

      let band = 0;
      for (let i = 0; i < crests.length; i++) {
        const d = Math.abs(u - crests[i]!);
        if (d >= halfWidth) continue;
        const edge = 1 - d / halfWidth;
        // Shallow curve so the band stays present across its width and only
        // the lip thins out.
        band = Math.pow(edge, 0.35);
        break;
      }
      if (band <= 0) continue;

      const cellIndex = c * rows + r;
      // Stable per cell, so the arc reads as a sparse sprinkle rather than a
      // solid stroke. The character still turns over inside `inkCell`.
      if (salt[cellIndex]! / 251 >= keep) continue;

      inkCell(
        scene.glyph,
        ctx,
        palette,
        0,
        band,
        fade * INWARD_ALPHA,
        px,
        py,
        salt[cellIndex]!,
        t,
      );
    }
  }
}

function paintDrift(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  palette: Palette,
  t: number,
  contentWidth: number,
  topFade: number,
) {
  const { cssWidth: w, cssHeight: h, cell, cols, rows, base, salt } = scene;
  // Vortex centres move once per frame, not once per cell.
  for (let i = 0; i < VORTEX_COUNT; i++) {
    const v = VORTICES[i]!;
    const angle = t * v.driftSpeed * TAU + v.driftPhase;
    vortexX[i] = (v.x * w) / base + Math.cos(angle) * v.driftRadius;
    vortexY[i] = (v.y * h) / base + Math.sin(angle) * v.driftRadius;
  }

  const envDrift = t * ENVELOPE_DRIFT;
  const centreX = w * 0.5;
  const plateau = contentWidth * 0.5 + SIDE_MARGIN;
  const topRamp = h * topFade;

  for (let c = 0; c < cols; c++) {
    const px = c * cell + cell * 0.5;
    const sx = px / base;

    const sideFade =
      1 - smoothstep((Math.abs(px - centreX) - plateau) / SIDE_FADE);
    // Whole columns drop out past the fade, and sampling the field for them
    // would be work thrown away.
    if (sideFade <= 0.02) continue;

    for (let r = 0; r < rows; r++) {
      const py = r * cell + cell * 0.5;
      const sy = py / base;

      const fade = topRamp > 0 ? sideFade * smoothstep(py / topRamp) : sideFade;
      if (fade <= 0.02) continue;

      let wx = sx;
      let wy = sy;
      for (let i = 0; i < VORTEX_COUNT; i++) {
        const dx = sx - vortexX[i]!;
        const dy = sy - vortexY[i]!;
        const q = (dx * dx + dy * dy) * VORTEX_FALLOFF[i]!;
        // Rational falloff rather than a Gaussian: no `exp` in the inner loop,
        // and the long tail is what lets the swirls blend into each other.
        const fall = VORTEX_STRENGTH[i]! / (1 + q * q);
        wx -= dy * fall;
        wy += dx * fall;
      }

      const env = flowNoise(
        wx * ENVELOPE_SCALE + 11.3 + envDrift,
        wy * ENVELOPE_SCALE + 4.7 - envDrift,
      );
      const amp = smoothstep((env - ENVELOPE_FLOOR) / ENVELOPE_RANGE);
      if (amp <= 0) continue;

      let best = 0;
      let bestSheet = 0;
      for (let s = 0; s < SHEETS.length; s++) {
        const sheet = SHEETS[s]!;
        const phase =
          wx * sheet.freqX +
          wy * sheet.freqY +
          flowNoise(
            wx * sheet.warpScale + sheet.seed,
            wy * sheet.warpScale + sheet.seed,
          ) *
            sheet.swell +
          t * sheet.speed;

        // Only the crest of each period is drawn; the rest of the period is the
        // gap between one wavefront and the next.
        const ridge = 0.5 + 0.5 * Math.cos(phase * TAU);
        const cut = 1 - sheet.width;
        if (ridge <= cut) continue;

        const intensity = amp * Math.pow((ridge - cut) / sheet.width, 0.8);
        if (intensity > best) {
          best = intensity;
          bestSheet = s;
        }
      }

      if (best * fade < 0.05) continue;

      // Glyphs turn over on their own slow clock, so a wavefront reads as live
      // data streaming through it rather than as a printed pattern.
      const i = c * rows + r;
      inkCell(
        scene.glyph,
        ctx,
        palette,
        bestSheet,
        best,
        fade,
        px,
        py,
        salt[i]!,
        t,
      );
    }
  }
}
