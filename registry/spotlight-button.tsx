"use client";
import * as React from "react";

export function useSpotlight<T extends HTMLElement>(
  responsiveness = 15,
  bothAxes = false,
  pulseRef?: React.RefObject<HTMLElement | null>,
) {
  const ref = React.useRef<T>(null);
  React.useEffect(() => {
    const el = ref.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | undefined;
    let x = 0,
      y = 0,
      vx = 0,
      vy = 0,
      tx = 0,
      ty = 0,
      last = 0,
      frame = 0,
      active = false;
    function spring(position: number, speed: number, goal: number, dt: number) {
      const offset = position - goal,
        drift = speed + responsiveness * offset,
        decay = Math.exp(-responsiveness * dt);
      return [
        goal + (offset + drift * dt) * decay,
        (speed - responsiveness * drift * dt) * decay,
      ];
    }
    function tick(now: number) {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      [x, vx] = spring(x, vx, tx, dt);
      [y, vy] = spring(y, vy, ty, dt);
      el.style.setProperty("--light-x", x + "px");
      el.style.setProperty("--light-y", bothAxes ? y + "px" : "96%");
      frame =
        Math.hypot(x - tx, y - ty, vx, vy) > 0.1
          ? requestAnimationFrame(tick)
          : 0;
    }
    function move(e: PointerEvent) {
      if (e.pointerType === "touch" || motion.matches) return;
      const box = el.getBoundingClientRect();
      tx = e.clientX - box.left;
      ty = bothAxes ? e.clientY - box.top : 0;
      if (!active) {
        active = true;
        animation ??= pulseRef?.current?.animate(
          [
            { transform: "scaleX(1)", offset: 0 },
            { transform: "scaleX(1)", offset: 0.1, easing: "ease-in-out" },
            { transform: "scaleX(1.25)", offset: 0.9 },
            { transform: "scaleX(1.25)", offset: 1 },
          ],
          {
            duration: 1800,
            direction: "alternate",
            iterations: Infinity,
          },
        );
        el.style.removeProperty("--spotlight-rest");
        animation?.play();
        el.style.setProperty("--spotlight-enter", "160ms");
        x = tx;
        y = ty;
        vx = vy = 0;
        el.style.setProperty("--lit", "1");
      }
      if (!frame) {
        last = performance.now();
        tick(last);
      }
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      active = false;
      if (animation && pulseRef?.current) {
        animation.pause();
        // Undo only the pulse expansion, keeping the configured radius intact.
        const scale = new DOMMatrixReadOnly(
          getComputedStyle(pulseRef.current).transform,
        ).a;
        el.style.setProperty("--spotlight-rest", String(1 / scale));
      }
      el.style.removeProperty("--spotlight-enter");
      el.style.removeProperty("--lit");
    }
    el.addEventListener("pointerenter", move);
    el.addEventListener("pointercancel", stop);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", stop);
    motion.addEventListener("change", stop);
    return () => {
      stop();
      animation?.cancel();
      el.removeEventListener("pointerenter", move);
      el.removeEventListener("pointercancel", stop);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", stop);
      motion.removeEventListener("change", stop);
    };
  }, [responsiveness, bothAxes, pulseRef]);
  return ref;
}

type Props = React.ComponentPropsWithoutRef<"button"> & {
  spotlightColor?: string;
  radius?: number;
  intensity?: number;
  responsiveness?: number;
  pulse?: boolean;
  fade?: number;
  rounding?: number;
  tracking?: "horizontal" | "both";
  size?: "small" | "medium" | "large";
};
export function SpotlightButton({
  spotlightColor: c = "#f12a5f",
  radius = 136,
  intensity = 0.76,
  responsiveness = 15,
  pulse = true,
  fade = 800,
  rounding = 12,
  tracking = "horizontal",
  size = "medium",
  children,
  className = "",
  style,
  type = "button",
  ...props
}: Props) {
  const glow = React.useRef<HTMLSpanElement>(null);
  const ref = useSpotlight<HTMLButtonElement>(
    responsiveness,
    tracking === "both",
    pulse ? glow : undefined,
  );
  const shape = {
    small: "h-9 px-4 text-sm",
    medium: "h-12 px-7",
    large: "h-14 px-10 text-lg",
  }[size];
  const center = "var(--light-x,50%) var(--light-y,96%)";
  return (
    <button
      type={type}
      ref={ref}
      className={`relative isolate overflow-hidden border border-white/20 bg-neutral-900 font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 ${shape} ${className}`}
      style={{ borderRadius: rounding, ...style }}
      {...props}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 motion-reduce:hidden"
        style={{
          opacity: `calc(var(--lit,0) * ${intensity})`,
          transformOrigin: center,
          transform: "scaleX(var(--spotlight-rest,1))",
          transition: `transform var(--spotlight-enter, ${fade * 0.65}ms) ease-in-out, opacity var(--spotlight-enter, ${fade}ms) ease-in-out`,
        }}
      >
        <span
          ref={glow}
          className="absolute"
          style={{
            // Keep both gradients inside the moving layer, even at the button edges.
            left: "var(--light-x,50%)",
            top: "var(--light-y,96%)",
            translate: "-50% -50%",
            width: radius * 2,
            height: "400%",
            background: `radial-gradient(ellipse 25% 19.5% at 50% ${tracking === "both" ? "50%" : "53%"},color-mix(in srgb,${c},white 36%),color-mix(in srgb,${c} 60%,transparent) 48%,transparent),radial-gradient(ellipse 50% 41.25% at center,${c},color-mix(in srgb,${c} 60%,transparent) 48%,transparent)`,
          }}
        />
      </span>
      {children}
    </button>
  );
}
