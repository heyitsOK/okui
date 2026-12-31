"use client";

import { useEffect, useRef } from "react";

// Original graphic: Isometric Noise Field II by Book of Shapes
// https://bookofshapes.com/patterns/iso_test_noise_field_2/#H4sIABLSNWsAA6tWylOyio420DE0jNWJNtQxNABSRjqGRkDKWMcIxDPRMdUDcU11jPSMzYEMMx2D2FgdpRKgxthaAOBbrqFBAAAA
// Animation by Omar Khan.

export type IsoFieldProps = {
  pattern?: "drift" | "ripple" | "diagonal";
  grid?: number;
  spacing?: number;
  lift?: number;
  frequency?: number;
  speed?: number;
  accent?: string;
  leftColor?: string;
  rightColor?: string;
  borderColor?: string;
  borderWidth?: number;
  surface?: "dark" | "light";
  animate?: boolean;
  className?: string;
};

export function IsoField({
  pattern = "drift",
  grid = 11,
  spacing = 0.5,
  lift = 0.65,
  frequency = 1,
  speed = 1,
  accent = "#dedede",
  surface = "dark",
  leftColor = surface === "light" ? "#fafafa" : "#101012",
  rightColor = surface === "light" ? "#fafafa" : "#101012",
  borderColor = surface === "light" ? "#52525b" : "#939398",
  borderWidth = 0.75,
  animate = true,
  className = "",
}: IsoFieldProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phase = useRef(0);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const n = Math.min(64, Math.max(1, Math.round(grid)));
    const pitch = 1 + Math.max(0, spacing);
    const span = (n - 1) * pitch;

    const half = Math.sqrt(3) / 2;
    // Project the grid from back to front so raised cubes occlude correctly.
    const cubes: { x: number; y: number; a: number; b: number; c: number }[] =
      [];
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const x = col - row;
        const y = col + row - n + 1;
        cubes.push({
          x: x * pitch * half,
          y: (y * pitch) / 2,
          a:
            frequency *
            (pattern === "ripple"
              ? Math.hypot(x, y) * Math.SQRT1_2 * 1.2
              : pattern === "diagonal"
                ? 0.9 * col
                : 0.52 * x + 0.35 * y),
          b: frequency * (0.23 * x - 0.74 * y),
          c: frequency * (1.12 * x + 0.91 * y),
        });
      }
    }
    const top = new Path2D();
    top.moveTo(0, -1);
    top.lineTo(half, -0.5);
    top.lineTo(0, 0);
    top.lineTo(-half, -0.5);
    top.closePath();
    const right = new Path2D();
    right.moveTo(0, 0);
    right.lineTo(half, -0.5);
    right.lineTo(half, 0.5);
    right.lineTo(0, 1);
    right.closePath();

    const outline = new Path2D();
    outline.moveTo(0, -1);
    outline.lineTo(half, -0.5);
    outline.lineTo(half, 0.5);
    outline.lineTo(0, 1);
    outline.lineTo(-half, 0.5);
    outline.lineTo(-half, -0.5);
    outline.closePath();
    const edges = new Path2D(outline);
    edges.moveTo(-half, -0.5);
    edges.lineTo(0, 0);
    edges.lineTo(half, -0.5);
    edges.moveTo(0, 0);
    edges.lineTo(0, 1);

    const draw = () => {
      const { width, height } = canvas;
      const unit =
        0.82 *
        Math.min(
          width / ((span + 1) * 2 * half),
          height / (span + 2 + 2 * Math.abs(lift)),
        );
      if (!unit) return;
      ctx.resetTransform();
      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = "round";
      ctx.lineWidth = (borderWidth * ratio) / unit;
      ctx.strokeStyle = borderColor;
      const t = phase.current;
      for (const cube of cubes) {
        const wave =
          pattern !== "drift"
            ? Math.cos(cube.a - t)
            : 0.52 * Math.sin(cube.a - t) +
              0.32 * Math.cos(cube.b + 1.3 * t) +
              0.16 * Math.sin(cube.c - 0.7 * t);
        ctx.setTransform(
          unit,
          0,
          0,
          unit,
          width / 2 + unit * cube.x,
          height / 2 + unit * (cube.y - lift * wave),
        );
        // Underpaint the entire cube to avoid seams with borders disabled.
        ctx.fillStyle = leftColor;
        ctx.fill(outline);
        ctx.fillStyle = rightColor;
        ctx.fill(right);
        ctx.fillStyle = accent;
        ctx.fill(top);
        if (borderWidth > 0) ctx.stroke(edges);
      }
    };
    let frame = 0;
    let previous = 0;
    let visible = false;
    let ratio = 1;
    const tick = (now: number) => {
      if (previous)
        phase.current += Math.min(now - previous, 64) * 0.001 * speed;
      previous = now;
      draw();
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      if (visible && animate && !motion.matches && lift && speed)
        frame = requestAnimationFrame(tick);
      else draw();
    };
    const resize = new ResizeObserver(([entry]) => {
      ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(entry.contentRect.width * ratio);
      canvas.height = Math.round(entry.contentRect.height * ratio);
      draw();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    resize.observe(canvas);
    observer.observe(canvas);
    motion.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      motion.removeEventListener("change", sync);
    };
  }, [
    pattern,
    grid,
    spacing,
    lift,
    frequency,
    speed,
    accent,
    leftColor,
    rightColor,
    borderColor,
    borderWidth,
    animate,
  ]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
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
