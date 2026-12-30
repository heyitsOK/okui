"use client";

import { useLayoutEffect, useRef } from "react";

const GAP = 40;
const SPEED = 48;

export interface MarqueeTruncateProps {
  children: string;
  truncateFrom?: "right" | "left";
  className?: string;
}

/** Wrap in an anchor or router link to keep a single interactive target. */
export function MarqueeTruncate({
  children,
  truncateFrom = "right",
  className = "",
}: MarqueeTruncateProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const idleRef = useRef<HTMLSpanElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const left = truncateFrom === "left";

  useLayoutEffect(() => {
    const root = rootRef.current!;
    const idle = idleRef.current!;
    const track = trackRef.current!;
    const copy = track.lastElementChild as HTMLElement;
    const target = root.closest("a, button") ?? root;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const hover = matchMedia("(hover: hover) and (pointer: fine)");
    let animation: Animation | undefined;
    let held = false;
    let start: Touch | undefined;
    let preview = false;

    let editing = false;
    let resumeOffset: number | undefined;
    let extending = false;
    let resumeTimer: number | undefined;
    const linked = target.matches("a[href]");
    const previousDrag = target.getAttribute("draggable");
    if (linked) {
      target.setAttribute("draggable", "false");
      idle.style.textDecorationLine = "underline";
      copy.style.textDecorationLine = "underline";
    }

    function stop() {
      preview = false;
      root.removeAttribute("data-playing");
      animation?.cancel();
      animation = undefined;
      idle.style.overflow = "";
      idle.style.textOverflow = editing ? "clip" : "";
      idle.style.direction = editing ? "ltr" : "";
      if (!editing) idle.scrollLeft = 0;
      copy.style.visibility = "hidden";
    }

    function update() {
      const active =
        preview ||
        (hover.matches && target.matches(":hover")) ||
        target.matches(":focus-visible");
      const width = idle.clientWidth;
      const textWidth = copy.getBoundingClientRect().width;
      const shift = textWidth - width;
      const overflow = width > 0 && shift > 1;
      root.toggleAttribute("data-overflow", overflow);
      root.style.touchAction =
        overflow && !motion.matches ? "pan-y pinch-zoom" : "";
      if (overflow && motion.matches) root.title = children;
      else root.removeAttribute("title");
      if (!overflow || !active || motion.matches || held || editing) {
        stop();
        return;
      }
      if (animation) return;
      // Move the actual selection with the text. Only the looping copy is inert.
      idle.scrollLeft = 0;
      idle.style.overflow = "visible";
      idle.style.textOverflow = "clip";
      idle.style.direction = "ltr";
      copy.style.left = `${textWidth + GAP}px`;
      const travel = textWidth + GAP;
      const offset = resumeOffset ?? (left ? shift : 0);
      const from = preview ? -offset : 0;
      const duration = Math.min(16, Math.max(4, travel / SPEED)) * 1000;
      animation = track.animate(
        [
          { transform: `translateX(${from}px)` },
          { transform: `translateX(${from - travel}px)` },
        ],
        {
          duration,
          iterations: preview ? 1 : Infinity,
          easing: "linear",
        },
      );
      if (preview) animation.onfinish = stop;
      // Start partway through the loop so the selectable copy returns at the left edge.
      else animation.currentTime = (offset / travel) * duration;
      root.setAttribute("data-playing", "");
      copy.style.visibility = "visible";
    }

    function touchStart(event: TouchEvent) {
      start = event.touches.length === 1 ? event.touches[0] : undefined;
    }

    function touchEnd(event: TouchEvent) {
      const origin = start;
      start = undefined;
      if (!origin || motion.matches || !root.hasAttribute("data-overflow"))
        return;
      const end = event.changedTouches[0];
      const distance = origin.clientX - end.clientX;
      if (distance < 40 || distance <= Math.abs(origin.clientY - end.clientY))
        return;
      // Suppress the synthesized click only after a deliberate horizontal swipe.
      if (event.cancelable) event.preventDefault();
      held = false;
      stop();
      preview = true;
      update();
    }

    function beginSelection() {
      window.clearTimeout(resumeTimer);
      if (editing) return;
      const shift = copy.offsetWidth - idle.clientWidth;
      const offset = animation
        ? root.getBoundingClientRect().left - track.getBoundingClientRect().left
        : left
          ? shift
          : 0;
      editing = true;
      stop();
      idle.scrollLeft = offset > copy.offsetWidth ? 0 : Math.min(offset, shift);
    }

    function finishSelection() {
      window.clearTimeout(resumeTimer);
      resumeOffset = idle.scrollLeft;
      editing = false;
      stop();
      update();
      resumeOffset = undefined;
    }

    function selectionChanged() {
      if (!editing && !root.hasAttribute("data-overflow")) return;
      const selection = document.getSelection();
      if (
        !selection ||
        selection.isCollapsed ||
        !idle.contains(selection.focusNode)
      ) {
        if (editing && !held) finishSelection();
        return;
      }
      beginSelection();
      // Keep the moving end in view in either direction, without scrolling the page.
      const caret = document.createRange();
      caret.setStart(selection.focusNode!, selection.focusOffset);
      caret.collapse(true);
      const rect = caret.getBoundingClientRect();
      const bounds = idle.getBoundingClientRect();
      if (rect.height) {
        if (rect.left < bounds.left)
          idle.scrollLeft += rect.left - bounds.left - 2;
        if (rect.right > bounds.right)
          idle.scrollLeft += rect.right - bounds.right + 2;
      }
      if (!held && !extending)
        resumeTimer = window.setTimeout(finishSelection, 600);
    }

    // Native drag selection can stop at a clipped edge. Extend the same range
    // while the pointer stays near that edge, even if it stops moving.
    let frame = 0;
    let edge = 0;
    let anchor: number | undefined;
    const text = idle.firstElementChild!.firstChild;

    function scrollSelection() {
      frame = 0;
      if (!held || !edge || anchor === undefined || !text) return;
      const bounds = idle.getBoundingClientRect();
      idle.scrollLeft += edge * 6;
      const x = edge < 0 ? bounds.left + 1 : bounds.right - 1;
      const caret = document.caretPositionFromPoint?.(
        x,
        bounds.top + bounds.height / 2,
      );
      const end = edge < 0 ? 0 : children.length;
      const atEnd =
        edge < 0
          ? idle.scrollLeft <= 0
          : idle.scrollLeft + idle.clientWidth >= idle.scrollWidth - 1;
      if (atEnd || caret?.offsetNode === text) {
        document
          .getSelection()
          ?.setBaseAndExtent(text, anchor, text, atEnd ? end : caret!.offset);
      }
      if (!atEnd) frame = requestAnimationFrame(scrollSelection);
    }

    function drag(event: PointerEvent) {
      if (!held || !text || !root.hasAttribute("data-overflow")) return;
      const selection = document.getSelection();
      if (anchor === undefined && selection?.anchorNode === text)
        anchor = selection.anchorOffset;
      const bounds = idle.getBoundingClientRect();
      edge =
        event.clientY < bounds.top - 12 || event.clientY > bounds.bottom + 12
          ? 0
          : event.clientX < bounds.left + 8
            ? -1
            : event.clientX > bounds.right - 8
              ? 1
              : 0;
      if (edge && !frame) frame = requestAnimationFrame(scrollSelection);
    }

    function press(event: PointerEvent) {
      if (
        event.button !== 0 ||
        event.pointerType === "touch" ||
        !root.hasAttribute("data-overflow")
      )
        return;
      anchor = undefined;
      held = true;
      window.addEventListener("pointermove", drag, options);
      beginSelection();
    }
    function release() {
      if (!held) return;
      window.removeEventListener("pointermove", drag);
      cancelAnimationFrame(frame);
      frame = 0;
      held = false;
      selectionChanged();
    }

    function keyDown(event: KeyboardEvent) {
      if (!event.shiftKey || !event.key.startsWith("Arrow")) return;
      const selection = document.getSelection();
      if (
        selection &&
        idle.contains(selection.focusNode) &&
        root.hasAttribute("data-overflow")
      ) {
        extending = true;
        beginSelection();
      }
    }

    const observer = new ResizeObserver(() => {
      stop();
      update();
    });
    observer.observe(idle);
    observer.observe(copy);
    const events = new AbortController();
    const options = { signal: events.signal };
    for (const event of ["mouseenter", "mouseleave", "focusin", "focusout"])
      target.addEventListener(event, update, options);
    motion.addEventListener("change", update, options);
    hover.addEventListener("change", update, options);
    root.addEventListener("touchstart", touchStart, {
      ...options,
      passive: true,
    });
    root.addEventListener("touchend", touchEnd, { ...options, passive: false });
    root.addEventListener("pointerdown", press, options);
    window.addEventListener(
      "blur",
      () => {
        extending = false;
        release();
        if (editing) finishSelection();
      },
      options,
    );
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    document.addEventListener("selectionchange", selectionChanged, options);
    document.addEventListener("keydown", keyDown, options);
    document.addEventListener(
      "keyup",
      (event) => {
        if (
          extending &&
          (event.key === "Shift" || event.key.startsWith("Arrow"))
        ) {
          extending = false;
          if (editing && !held) selectionChanged();
        }
      },
      options,
    );
    update();
    return () => {
      events.abort();
      cancelAnimationFrame(frame);
      window.clearTimeout(resumeTimer);
      if (linked) {
        if (previousDrag === null) target.removeAttribute("draggable");
        else target.setAttribute("draggable", previousDrag);
      }
      editing = false;
      observer.disconnect();
      stop();
    };
  }, [children, left]);

  return (
    <span
      ref={rootRef}
      className={`relative block min-w-0 overflow-clip ${className}`}
    >
      <span ref={trackRef} dir="ltr" className="relative block">
        <span
          ref={idleRef}
          dir={left ? "rtl" : "ltr"}
          className="block truncate select-text"
        >
          <bdi dir="ltr">{children}</bdi>
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none invisible absolute top-0 left-0 w-max whitespace-nowrap select-none"
        >
          {children}
        </span>
      </span>
    </span>
  );
}
