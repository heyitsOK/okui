"use client";

import { useEffect, useRef } from "react";

export type DitherProps = {
  scene?: "peak" | "ridges" | "wave" | "helix";
  accent?: string;
  surface?: "dark" | "light";
  cell?: number;
  animate?: boolean;
  climber?: boolean;
  progress?: number;
  className?: string;
};

// Set a height on the positioned parent. Match surface to its background color.
export function Dither({
  scene = "peak",
  accent = "#2e34fe",
  surface = "dark",
  cell = 4,
  animate = true,
  climber = true,
  progress = 0.55,
  className = "",
}: DitherProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const climb = useRef(progress);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    climb.current = progress;
    redraw.current?.();
  }, [progress]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const size = Number.isFinite(cell) ? Math.max(2, cell) : 4;
    const hex = /^#[a-f0-9]{6}$/i.test(accent) ? accent : "#2e34fe";
    const rgb = parseInt(hex.slice(1), 16);
    const ink: Rgb = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
    const dark = surface === "dark";
    const deep = dark
      ? mix(ink, [8, 8, 20], 0.55)
      : mix(ink, [255, 255, 255], 0.85);
    const near = dark ? mix(ink, white, 0.12) : mix(ink, black, 0.08);
    const highlight = dark ? mix(ink, white, 0.66) : mix(ink, black, 0.32);
    let visible = false;
    let frame = 0;
    let last = 0;
    let image: ImageData | undefined;
    const paint = () => {
      if (!visible || !image) return;
      const { width, height, data } = image;
      data.fill(0);
      // Every example draws on the same grid. A brighter mark passes more
      // thresholds, leaving fewer transparent cells between its pixels.
      const dot: Dot = (x, y, brightness, color) => {
        if (brightness <= (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64) return;
        const i = (y * width + x) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = 255;
      };
      const grid = {
        width,
        height,
        deep,
        near,
        highlight,
        dot,
        time: elapsed.current,
      };
      if (scene === "helix") drawHelix(grid);
      else if (scene === "ridges") drawRidges(grid);
      else if (scene === "wave") drawWave(grid);
      else {
        const summit = 0.58;
        drawPeak(grid, summit);
        if (climber) drawRope(grid, summit, climb.current, dark);
      }
      ctx.putImageData(image, 0, 0);
    };
    function tick(now: number) {
      if (now - last >= 1000 / 30 - 1) {
        elapsed.current += Math.min(now - last, 100) / 1000;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      if (!visible || !image) return;
      paint();
      if (animate && !motion.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    const resize = new ResizeObserver(([{ contentRect }]) => {
      const w = Math.round(contentRect.width / size);
      const h = Math.round(contentRect.height / size);
      if (w < 1 || h < 1) image = undefined;
      else {
        canvas.width = w;
        canvas.height = h;
        image = ctx.createImageData(w, h);
      }
      refresh();
    });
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
  }, [scene, accent, surface, cell, animate, climber]);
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
        imageRendering: "pixelated",
      }}
    />
  );
}

type Dot = (x: number, y: number, brightness: number, color: Rgb) => void;
type Grid = {
  width: number;
  height: number;
  deep: Rgb;
  near: Rgb;
  highlight: Rgb;
  time: number;
  dot: Dot;
};
const white: Rgb = [255, 255, 255],
  black: Rgb = [0, 0, 0];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
// Bayer ordered-dither threshold matrix
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36,
  14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
];

type Rgb = [number, number, number];

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

// Replace a silhouette to make a new graphic. Coordinates run from 0 to 1.
// Single-mountain silhouette
function peakShape(u: number, aU: number): number {
  let y1 = 9;
  const l0 = aU - 0.3;
  const r0 = aU + 0.55;
  const aY = 0.075;
  if (u >= l0 && u <= r0) {
    const t = u <= aU ? (aU - u) / (aU - l0) : (u - aU) / (r0 - aU);
    if (t < 1) y1 = aY + Math.pow(t, u <= aU ? 1.08 : 1.22) * (1.06 - aY);
  }
  let y2 = 9;
  const bU = aU + 0.24;
  const bY = 0.42;
  if (u >= bU - 0.17 && u <= bU + 0.45) {
    const t2 = u <= bU ? (bU - u) / 0.17 : (u - bU) / 0.45;
    if (t2 < 1) y2 = bY + Math.pow(t2, 0.95) * (1.06 - bY);
  }
  return Math.min(y1, y2);
}

function drawPeak(
  { width, height, deep, near, highlight, dot, time }: Grid,
  summit: number,
) {
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const ridge =
      peakShape(u, summit) -
      0.022 * Math.abs(Math.sin(u * 43 + 1.3)) -
      0.013 * Math.abs(Math.sin(u * 71)) -
      0.026 * Math.abs(Math.sin(u * 13 - 0.4));
    const ground =
      0.968 -
      0.016 * Math.abs(Math.sin(u * 6.5 + 2)) -
      0.007 * Math.abs(Math.sin(u * 23));
    const face = Math.max(
      0.22,
      clamp(
        0.5 -
          (peakShape(u + 0.012, summit) - peakShape(u - 0.012, summit)) * 10,
      ),
    );
    const sweep = clamp(1 - Math.abs(u - (((time * 0.05) % 2.2) - 0.6)) / 0.18);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const depth = v - Math.min(ground, ridge);
      const glow = clamp(
        1 - Math.hypot((u - summit) * 1.9, (v - 0.075) * 1.05) / 0.3,
      );
      if (depth < 0) {
        if (glow) dot(x, y, glow * glow * 0.42, mix(deep, highlight, glow));
        continue;
      }
      const crest = clamp(1 - depth / (0.02 + 2.5 / height));
      if (ground < ridge)
        dot(x, y, 0.06 + crest * 0.12, mix(deep, near, 0.3 + crest * 0.3));
      else {
        const body =
          (0.1 + 0.3 * face) * (1 - 0.55 * clamp(depth * 1.35)) +
          glow * glow * 0.3 +
          0.018 * Math.sin(y * 0.5 + u * 14) +
          sweep * 0.05 * (0.3 + face);
        dot(
          x,
          y,
          body + crest * (0.55 + 0.35 * face),
          mix(mix(deep, near, 0.18 + face * 0.55), highlight, crest ** 2),
        );
      }
    }
  }
}
// 13x16 robot sprite frames
// "3" head/bright · "2" body (dithered) · "1" visor dark · "4" accent eyes
const F0 = [
  "......3......",
  "......2......",
  "......2......",
  "...3333333...",
  "..333333333..",
  "..311414113..",
  "..333333333..",
  "....33333....",
  "..2.22222.2..",
  "..2.22222.2..",
  "....22222....",
  "....22222....",
  ".....2.2.....",
  ".....2.2.....",
  "....2...2....",
  ".............",
];
const F1 = [
  ".............",
  "......3......",
  "......2......",
  "...3333333...",
  "..333333333..",
  "..311414113..",
  "..333333333..",
  "....33333....",
  "..2.22222.2..",
  "..2.22222.2..",
  "....22222....",
  "....22222....",
  ".....2.2.....",
  "....2...2....",
  "...2.....2...",
  ".............",
];

function drawRope(
  { width, height, deep, near, highlight, time, dot }: Grid,
  summit: number,
  progress: number,
  dark: boolean,
) {
  const knot = Math.round(height * 0.075);
  const anchor = Math.round(width * summit);
  const center = (y: number) =>
    anchor +
    Math.round((0.6 + (2 * y) / height) * Math.sin(y * 0.021 + time * 0.35));
  for (let y = knot; y < height; y++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = center(y) + dx;
      if (x < 0 || x >= width) continue;
      const twist = 0.72 + 0.28 * Math.sin(y * 1.68 + dx * 3.2);
      dot(
        x,
        y,
        (dx === 0 ? 0.94 : 0.28 * twist) * (1 - (0.22 * y) / height),
        mix(deep, highlight, twist),
      );
    }
    if (y - knot < 3)
      for (let dx = -1; dx <= 1; dx++) {
        const x = anchor + dx;
        if (x >= 0 && x < width) dot(x, y, 1, highlight);
      }
  }
  // Drive progress from a scroll fraction or a step in your own flow.
  const bottom = Math.max(0, height - 17);
  const top = Math.min(bottom, knot + 5);
  const start = Math.round(bottom - clamp(progress) * (bottom - top));
  const sprite = Math.floor(start / 3) % 2 ? F1 : F0;
  const left = center(start + 7) - 6;
  const visor: Rgb = [16, 16, 24];
  const colors = [
    deep,
    visor,
    mix(near, highlight, 0.6),
    dark ? white : highlight,
    time % 3.6 > 3.38 ? visor : dark ? near : white,
  ];
  sprite.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const x = left + c,
        y = start + r;
      if (row[c] === "." || x < 0 || x >= width || y >= height) continue;
      dot(x, y, 1, colors[Number(row[c])]);
    }
  });
}
function drawRidges({
  width: W,
  height: H,
  deep,
  near,
  highlight,
  dot,
  time: t,
}: Grid) {
  const N = 5;
  const horizon = H * 0.54;
  const span = Math.max(1, H - horizon);
  const tops = new Float32Array(N);

  for (let x = 0; x < W; x++) {
    const u = x / W;
    for (let i = 0; i < N; i++) {
      const phase = i * 7.31 + t * (0.014 + 0.006 * i);
      const f0 = 1.05 + 0.5 * i;
      const s1 = Math.sin(u * 6.28318 * f0 + phase);
      const s2 = Math.sin(u * 6.28318 * f0 * 2.13 + phase * 1.7 + i * 1.3);
      const s3 = Math.sin(u * 6.28318 * f0 * 4.31 + phase * 0.9 + i * 2.1);
      let ridge =
        0.56 * (1 - Math.abs(s1)) +
        0.29 * (1 - Math.abs(s2)) +
        0.15 * (1 - Math.abs(s3));
      ridge = Math.pow(ridge, 1.2);
      const baseY = horizon + (i / (N - 1)) * span * 0.9;
      const amp = span * (0.22 + 0.1 * i);
      tops[i] = baseY - amp * ridge;
    }

    for (let y = 0; y < H; y++) {
      let owner = N - 1;
      while (owner >= 0 && tops[owner] > y) owner--;
      if (owner < 0) continue;
      const face = owner / (N - 1);
      const depth = y - tops[owner];
      const rim = clamp(1 - depth / (span * 0.045 + 3));
      const body =
        (0.15 + 0.22 * face) * (1 - 0.55 * clamp((depth / span) * 1.8));
      dot(
        x,
        y,
        body + rim * 0.48 * (0.45 + face),
        mix(mix(deep, near, face), highlight, rim * 0.8),
      );
    }
  }
}
// Full-width rolling wave surface (y fraction: smaller = higher on canvas)
function waveShape(u: number, t: number): number {
  const w1 = Math.sin(u * Math.PI * 2 * 2.4 + t * 0.35);
  const w2 = Math.sin(u * Math.PI * 2 * 1.15 + t * 0.18 + 1.8) * 0.48;
  const w3 = Math.sin(u * Math.PI * 2 * 4.6 + t * 0.22 + 0.6) * 0.22;
  const wave = (w1 + w2 + w3) / 1.7;
  // Inverted: crests near top, troughs dip down — keeps lower canvas clear for UI
  return 0.38 - wave * 0.12;
}

function drawWave({ width, height, deep, near, highlight, dot, time }: Grid) {
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const wave = waveShape(u, time);
    const edge =
      wave +
      0.018 * Math.abs(Math.sin(u * 43 + 1.3)) +
      0.01 * Math.abs(Math.sin(u * 71)) +
      0.02 * Math.abs(Math.sin(u * 13 - 0.4));
    const face = Math.max(
      0.22,
      clamp(
        0.5 + (waveShape(u + 0.012, time) - waveShape(u - 0.012, time)) * 12,
      ),
    );
    const crest = clamp((wave - 0.26) / 0.24);
    for (let y = 0; y < height; y++) {
      const depth = edge - y / height;
      if (depth < 0) {
        const glow = crest * clamp(1 + depth * 5);
        if (glow) dot(x, y, glow * glow * 0.38, mix(deep, near, glow));
      } else {
        const rim = clamp(1 - depth / (0.02 + 2.5 / height));
        const body =
          (0.1 + 0.3 * face) * (1 - 0.55 * clamp(depth * 1.35)) +
          crest * crest * 0.22;
        dot(
          x,
          y,
          body + rim * (0.55 + 0.35 * face),
          mix(mix(deep, near, 0.18 + face * 0.55), highlight, rim ** 2),
        );
      }
    }
  }
}
type Point = { x: number; y: number };
function drawHelix({ width, height, deep, near, highlight, dot, time }: Grid) {
  const axisX = width * 1.08;
  const axisY = -height * 0.86;
  const axisLength = Math.hypot(axisX, axisY);
  const ux = axisX / axisLength;
  const uy = axisY / axisLength;
  const vx = -uy;
  const vy = ux;
  const centerX = width * 0.51;
  const centerY = height * 0.48;
  const nodeCount = 21;
  const strandLength = axisLength * 1.04;
  const baseHalfWidth = Math.min(width, height) * 0.24;
  const rotation = time * 0.42;

  const toPoint = (
    center: Point,
    longX: number,
    longY: number,
    q: number,
    r: number,
  ): Point => ({
    x: center.x + longX * q + ux * r,
    y: center.y + longY * q + uy * r,
  });

  const rasterize = (polygon: Point[], brightness: number, color: Rgb) => {
    let minX = width - 1;
    let maxX = 0;
    let minY = height - 1;
    let maxY = 0;
    for (const point of polygon) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    const x0 = Math.max(0, Math.floor(minX));
    const x1 = Math.min(width - 1, Math.ceil(maxX));
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(height - 1, Math.ceil(maxY));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let inside = false;
        for (
          let current = 0, previous = polygon.length - 1;
          current < polygon.length;
          previous = current++
        ) {
          const a = polygon[current];
          const b = polygon[previous];
          if (
            a.y > y + 0.5 !== b.y > y + 0.5 &&
            x + 0.5 < ((b.x - a.x) * (y + 0.5 - a.y)) / (b.y - a.y) + a.x
          ) {
            inside = !inside;
          }
        }
        if (!inside) continue;

        dot(x, y, brightness, color);
      }
    }
  };
  for (let i = 0; i < nodeCount; i++) {
    const progress = i / (nodeCount - 1);
    const along = (progress - 0.5) * strandLength;
    const center = {
      x: centerX + ux * along,
      y: centerY + uy * along,
    };
    // Each prism follows the previous one through the turn, creating a
    // delayed corkscrew rather than a rigidly rotating ladder.
    const phase = rotation - i * 0.47;
    const depth = Math.sin(phase);
    const foreshorten = 0.22 + 0.78 * Math.abs(Math.cos(phase));
    const widthVariation = 0.82 + 0.18 * Math.sin(i * 1.73 + 0.4);
    const halfWidth = baseHalfWidth * foreshorten * widthVariation;
    const centerThickness = (strandLength / nodeCount) * (0.32 + 0.05 * depth);
    const endThickness = centerThickness * 0.4;
    const tilt = Math.sin(phase) * 0.16;
    const longX = vx * Math.cos(tilt) + ux * Math.sin(tilt);
    const longY = vy * Math.cos(tilt) + uy * Math.sin(tilt);
    const extrusionSize = centerThickness * (0.3 + Math.abs(depth) * 0.4);
    const extrusion = {
      x: ux * extrusionSize + longX * depth * 1.3,
      y: uy * extrusionSize + longY * depth * 1.3,
    };
    const front = [
      toPoint(center, longX, longY, -halfWidth, -endThickness),
      toPoint(center, longX, longY, 0, -centerThickness),
      toPoint(center, longX, longY, halfWidth, -endThickness),
      toPoint(center, longX, longY, halfWidth, endThickness),
      toPoint(center, longX, longY, 0, centerThickness),
      toPoint(center, longX, longY, -halfWidth, endThickness),
    ];
    const back = front.map((point) => ({
      x: point.x + extrusion.x,
      y: point.y + extrusion.y,
    }));
    const faceColor = mix(near, highlight, 0.2 + Math.max(0, depth) * 0.5);

    rasterize(back, 0.25, deep);
    rasterize(
      [front[0], front[1], front[2], back[2], back[1], back[0]],
      0.42 + Math.max(0, -depth) * 0.18,
      mix(deep, near, 0.34),
    );
    rasterize(
      [front[3], front[4], front[5], back[5], back[4], back[3]],
      0.3 + Math.max(0, depth) * 0.15,
      mix(deep, near, 0.18),
    );
    rasterize(
      [front[2], front[3], back[3], back[2]],
      0.5,
      mix(deep, highlight, 0.28),
    );
    rasterize(front, 0.56 + Math.max(0, depth) * 0.2, faceColor);

    // A narrow specular band travels independently across every face.
    const reflectionProgress = ((time * 0.2 + i * 0.073) % 1) * 2 - 1;
    const reflectionCenter = reflectionProgress * halfWidth;
    const reflectionHalfWidth = Math.max(1.2, halfWidth * 0.075);
    const q0 = Math.max(-halfWidth, reflectionCenter - reflectionHalfWidth);
    const q1 = Math.min(halfWidth, reflectionCenter + reflectionHalfWidth);
    if (q1 > q0) {
      const thicknessAt = (q: number) =>
        endThickness +
        (centerThickness - endThickness) *
          (1 - Math.abs(q) / Math.max(1, halfWidth));
      rasterize(
        [
          toPoint(center, longX, longY, q0, -thicknessAt(q0)),
          toPoint(center, longX, longY, q1, -thicknessAt(q1)),
          toPoint(center, longX, longY, q1, thicknessAt(q1)),
          toPoint(center, longX, longY, q0, thicknessAt(q0)),
        ],
        0.96,
        highlight,
      );
    }
  }
}
