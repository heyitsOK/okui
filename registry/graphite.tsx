"use client";
import * as React from "react";
type Props = {
  spotlightColor?: string;
  brightness?: number;
  width?: number;
  angle?: number;
  grain?: number;
  vignette?: number;
  particles?: boolean;
  tracking?: boolean;
  responsiveness?: number;
  className?: string;
};
export function Graphite({
  spotlightColor = "#f12a5f",
  brightness = 1,
  width = 1,
  angle = 0.493,
  grain = 1,
  vignette = 1,
  particles = true,
  tracking = true,
  responsiveness = 15,
  className = "",
}: Props) {
  const surface = React.useRef<HTMLCanvasElement>(null);
  // Keep the seeded texture, lighting and motion independent during live edits.
  const renderer = React.useRef<ReturnType<typeof createRenderer> | null>(null);
  React.useEffect(() => {
    const engine = createRenderer(surface.current!);
    renderer.current = engine;
    return () => {
      engine.destroy();
      renderer.current = null;
    };
  }, []);
  React.useEffect(() => {
    renderer.current?.light(spotlightColor, brightness, width);
  }, [spotlightColor, brightness, width]);
  React.useEffect(() => {
    renderer.current?.texture(grain, vignette);
  }, [grain, vignette]);
  React.useEffect(() => {
    renderer.current?.motion(angle, particles, tracking, responsiveness);
  }, [angle, particles, tracking, responsiveness]);
  return (
    <div
      aria-hidden
      className={
        "pointer-events-none absolute inset-0 isolate overflow-hidden bg-[#111] " +
        className
      }
    >
      <canvas
        className="absolute top-0 left-0 origin-top-left"
        style={{ maxWidth: "none" }}
      />
      <canvas
        ref={surface}
        className="absolute inset-0 size-full mix-blend-multiply"
      />
      <canvas className="absolute inset-0 size-full" />
    </div>
  );
}

function createRenderer(canvas: HTMLCanvasElement) {
  const size = 800;
  let spotlightColor: string;
  let grain: number,
    vignette: number,
    angle = 0,
    particles: boolean,
    tracking: boolean,
    responsiveness: number;
  let dimensions: DOMRectReadOnly | undefined;
  let paintTexture: (() => void) | undefined;
  const beam = canvas.previousElementSibling as HTMLCanvasElement;
  const glints = canvas.nextElementSibling as HTMLCanvasElement;
  const ctx = canvas.getContext("2d", { alpha: false })!;

  beam.width = beam.height = size;
  const lamp = beam.getContext("2d")!;
  const map = lamp.createImageData(size, size);
  function light(color: string, brightness: number, width: number) {
    spotlightColor = color;
    const rgb = parseInt(spotlightColor.slice(1), 16);

    for (let x = 0; x < size; x++) {
      const s = x / size - 0.125;
      const u = Math.max(0, s);
      const sigma = width * (0.019 + 0.096 * u);
      const intensity =
        brightness * (112 * Math.exp(-((u / 0.145) ** 1.55)) + 108);
      for (let y = 0; y <= size / 2; y++) {
        const d = y / size - 0.5;
        const r2 = (s * s + d * d) / 0.81;
        const fade = Math.exp(
          -r2 * r2 * Math.sqrt(r2) - 0.5 * (Math.min(0, s) / 0.028) ** 2,
        );
        const profile =
          0.76 * Math.exp(-0.5 * (d / sigma) ** 2) +
          0.24 * Math.exp(-0.5 * (d / (sigma * 2.3)) ** 2);
        const i = (y * size + x) * 4;
        map.data[i] = rgb >> 16;
        map.data[i + 1] = (rgb >> 8) & 255;
        map.data[i + 2] = rgb & 255;
        map.data[i + 3] = intensity * profile * fade;
      }
    }
    // Mirror whole rows instead of evaluating both sides of the beam.
    const stride = size * 4;
    for (let y = 1; y < size / 2; y++)
      map.data.copyWithin((size - y) * stride, y * stride, (y + 1) * stride);
    lamp.putImageData(map, 0, 0);

    reflect(current);
  }
  // Fixed facets respond to the spring's actual angle, with no idle flicker.
  const glintContext = glints.getContext("2d")!;
  const facets: {
    u: number;
    v: number;
    angle: number;
    roughness: number;
    strength: number;
    x: number;
    y: number;
    w: number;
    h: number;
  }[] = [];
  function reflect(direction: number) {
    glintContext.clearRect(0, 0, glints.width, glints.height);
    if (!particles) return;
    const cos = Math.cos(direction),
      sin = Math.sin(direction);
    glintContext.fillStyle = `color-mix(in srgb, ${spotlightColor}, white 50%)`;
    for (const f of facets) {
      const tilt = (direction - f.angle) / f.roughness;
      if (Math.abs(tilt) > 3) continue;
      // Sample the same light map that illuminates the matte surface.
      const x = Math.floor(size * (0.125 + (f.u * cos + f.v * sin)));
      const y = Math.floor(size * (0.5 + (f.v * cos - f.u * sin)));
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const light = map.data[(y * size + x) * 4 + 3];
      const amount =
        (f.strength * Math.exp(-0.5 * tilt * tilt) * light) / (light + 80);
      if (amount < 0.012) continue;
      glintContext.globalAlpha = amount;
      glintContext.fillRect(f.x, f.y, f.w, f.h);
    }
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let resting = angle,
    current = angle,
    goal = angle,
    velocity = 0,
    last = 0,
    frameId = 0;
  function orient() {
    reflect(current);
    beam.style.transform = "rotate(" + current + "rad) translate(-12.5%, -50%)";
  }
  function reset() {
    cancelAnimationFrame(frameId);
    frameId = velocity = 0;
    goal = current = resting;
    orient();
  }
  function tick(now: number) {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const offset = current - goal,
      drift = velocity + responsiveness * offset,
      decay = Math.exp(-responsiveness * dt);
    current = goal + (offset + drift * dt) * decay;
    velocity = (velocity - responsiveness * drift * dt) * decay;
    frameId =
      Math.abs(current - goal) + Math.abs(velocity) > 0.0005
        ? requestAnimationFrame(tick)
        : 0;
    orient();
  }
  function aim(next: number) {
    goal = next;
    if (!frameId) {
      last = performance.now();
      frameId = requestAnimationFrame(tick);
    }
  }
  function move(event: PointerEvent) {
    if (!tracking || reduced.matches || event.pointerType === "touch") return;
    const box = canvas.getBoundingClientRect();
    aim(
      Math.atan2(
        Math.max(0, event.clientY - box.top),
        Math.max(0, event.clientX - box.left),
      ),
    );
  }
  const leave = () => {
    if (tracking && !reduced.matches) aim(resting);
  };
  const host = canvas.parentElement!.parentElement!;
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerleave", leave);
  reduced.addEventListener("change", reset);

  function updateAngle() {
    if (!dimensions?.width) return;
    resting = Math.atan(
      Math.tan(angle) *
        Math.min(3, (1.8 * dimensions.height) / dimensions.width),
    );
  }
  delete canvas.dataset.ready;
  const observer = new ResizeObserver(([{ contentRect: box }]) => {
    dimensions = box;
    const extent = 1.22 * Math.hypot(box.width, box.height);
    beam.style.width = beam.style.height = extent + "px";
    updateAngle();
    const ratio = Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(4000000 / (box.width * box.height)),
    );
    const W = Math.round(box.width * ratio),
      H = Math.round(box.height * ratio);
    if (
      !W ||
      !H ||
      (canvas.width === W && canvas.height === H && canvas.dataset.ready)
    )
      return;
    glints.width = W;
    glints.height = H;
    facets.length = 0;
    canvas.width = W;
    canvas.height = H;
    const frame = ctx.createImageData(W, H);
    let seed = 0x74d351;
    function random() {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    }
    // Interpolate two independent scales of mottling under the finer dust.
    function variation(step: number) {
      const stride = Math.ceil(W / step) + 1;
      const grid = Float32Array.from(
        { length: stride * (Math.ceil(H / step) + 1) },
        () => random() - 0.5,
      );
      return (x: number, y: number) => {
        const i = Math.floor(y / step) * stride + Math.floor(x / step);
        const a = (x % step) / step,
          b = (y % step) / step;
        return (
          (1 - b) * (grid[i] * (1 - a) + grid[i + 1] * a) +
          b * (grid[i + stride] * (1 - a) + grid[i + stride + 1] * a)
        );
      };
    }
    const fine = variation(3),
      coarse = variation(17);
    const surface = new Float32Array(W * H);
    for (let i = 0; i < surface.length; i++) {
      const fleck = random() < 0.055 ? random() * 4 : 0;
      surface[i] += (random() + random() - 1) * 1.35 + fleck - 0.16;
      if (fleck && i % W && i >= W) {
        surface[i - 1] += fleck * random() * 0.45;
        surface[i - W] += fleck * random() * 0.45;
      }
    }
    // Pick facets from the fine speckles before mixing in the coarser grain.
    for (let i = 0; i < surface.length; i++) {
      if (surface[i] < 2.3 || random() > 0.32 / (ratio * ratio)) continue;
      const x = i % W,
        y = Math.floor(i / W);
      const length = ratio * (0.85 + random() ** 3 * 1.45);
      const thickness = ratio * (0.55 + random() * 0.55);
      const horizontal = random() < 0.6;
      facets.push({
        x,
        y,
        u: x / (extent * ratio),
        v: y / (extent * ratio),
        w: horizontal ? length : thickness,
        h: horizontal ? thickness : length,
        angle: Math.atan2(y, x) + (random() - 0.5) * 0.48,
        roughness: 0.023 + random() * 0.054,
        strength: 0.24 + 0.72 * random() ** 2,
      });
    }

    // Randomness and interpolation only depend on the pixel dimensions.
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        surface[y * W + x] += 2.4 * fine(x, y) + 1.6 * coarse(x, y);
      }
    paintTexture = () => {
      for (let row = 0; row < H; row++) {
        const edgeY = ((2 * row) / H - 1) ** 2;
        for (let col = 0; col < W; col++) {
          const i = row * W + col;
          const edge = edgeY + ((2 * col) / W - 1) ** 2;
          // Reflectance varies in screen space, so illumination reveals the same flecks.
          const value =
            (153 + grain * 17 * surface[i]) * (1 - vignette * 0.065 * edge);
          frame.data[i * 4] =
            frame.data[i * 4 + 1] =
            frame.data[i * 4 + 2] =
              value;
          frame.data[i * 4 + 3] = 255;
        }
      }

      ctx.putImageData(frame, 0, 0);
    };
    paintTexture();
    reset();
    canvas.dataset.ready = "true";
  });
  observer.observe(canvas);
  return {
    light,
    texture(strength: number, falloff: number) {
      grain = strength;
      vignette = falloff;
      paintTexture?.();
    },
    motion(radians: number, glint: boolean, track: boolean, speed: number) {
      angle = radians;
      particles = glint;
      tracking = track;
      responsiveness = speed;
      updateAngle();
      reset();
    },
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frameId);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      reduced.removeEventListener("change", reset);
    },
  };
}
