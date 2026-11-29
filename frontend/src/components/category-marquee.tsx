"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { GeologicalCategory } from "@/content/types";
import { CatalogueCard } from "./catalogue-card";
import { NeoBadge } from "./neo-badge";
import styles from "./category-marquee.module.css";

const SPEED = 60;
const RAMP_SECONDS = 0.8;
const DRAG_THRESHOLD = 5;

type RailControls = {
  move: (direction: number) => void;
  hold: () => void;
  dragBy: (delta: number) => void;
  release: (delay: number) => void;
};
type Drag = { id: number; startX: number; startY: number; lastX: number; moved: boolean };

export function CategoryMarquee({ categories }: { categories: GeologicalCategory[] }) {
  const viewportRef = useRef<HTMLElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const controls = useRef<RailControls>(null);
  const drag = useRef<Drag>(null);
  const suppressClick = useRef(false);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    if (!viewportRef.current || !groupRef.current) return;
    const viewport = viewportRef.current;
    const group = groupRef.current;
    let width = 0;
    let viewportWidth = 0;
    let direction = 1;
    let looping = false;
    let position = 0;
    let lastWrite = Number.NaN;
    let visible = false;
    let keyboardFocus = false;
    let frame = 0;
    let lastTime = 0;
    let speed = 0;
    let resumeAt = 0;

    function write(next: number) {
      // Recenter into the middle copy at the same point in the sequence.
      position = looping
        ? width + (((next - width) % width) + width) % width
        : Math.max(0, Math.min(width - viewportWidth, next));
      if (position !== lastWrite) {
        lastWrite = position;
        viewport.scrollLeft = direction * position;
      }
    }

    function tick(time: number) {
      frame = 0;
      if (!looping || !visible || document.hidden || drag.current || keyboardFocus) {
        lastTime = speed = 0;
        return;
      }
      const seconds = lastTime ? Math.min((time - lastTime) / 1000, 0.032) : 0;
      lastTime = time;
      if (time >= resumeAt) {
        speed = Math.min(SPEED, speed + SPEED * seconds / RAMP_SECONDS);
        write(position + speed * seconds);
      }
      schedule();
    }

    function schedule() {
      if (!frame && looping && visible && !document.hidden && !drag.current && !keyboardFocus) {
        frame = requestAnimationFrame(tick);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = lastTime = speed = 0;
    }

    function measure() {
      const oldWidth = width;
      const wasLooping = looping;
      const offset = wasLooping ? position - oldWidth : position;
      width = group.getBoundingClientRect().width;
      viewportWidth = viewport.clientWidth;
      direction = getComputedStyle(viewport).direction === "rtl" ? -1 : 1;
      const scrollable = width > viewportWidth + 1;
      looping = scrollable;
      viewport.classList.toggle(styles.looping, looping);
      viewport.classList.toggle(styles.draggable, scrollable);
      setScrollable(scrollable);
      if (!looping || !wasLooping || width !== oldWidth) {
        lastWrite = Number.NaN;
        write(offset + (looping ? width : 0));
      }
      if (looping) schedule();
      else stop();
    }

    function onScroll() {
      const current = direction * viewport.scrollLeft;
      if (Math.abs(lastWrite - current) < 1) return;
      position = lastWrite = current;
      speed = 0;
      resumeAt = performance.now() + 160;
      if (looping && !keyboardFocus && (current < width || current >= width * 2)) write(current);
      schedule();
    }

    function onFocus() {
      keyboardFocus = viewport.matches(":focus-visible") || Boolean(viewport.querySelector(":focus-visible"));
      if (keyboardFocus) stop();
      else schedule();
    }

    function onBlur(event: FocusEvent) {
      if (event.relatedTarget instanceof Node && viewport.contains(event.relatedTarget)) return;
      keyboardFocus = false;
      schedule();
    }

    function onVisibility() {
      if (document.hidden) stop();
      else schedule();
    }

    controls.current = {
      move(step) {
        stop();
        write(position + step * Math.min(width, viewportWidth * 0.8));
        resumeAt = performance.now() + 500;
        schedule();
      },
      hold() {
        stop();
        resumeAt = 0;
      },
      dragBy(delta) { write(position - delta * direction); },
      release(delay) {
        resumeAt = performance.now() + delay;
        schedule();
      },
    };

    const resize = new ResizeObserver(measure);
    resize.observe(viewport);
    resize.observe(group);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else stop();
    });
    intersection.observe(viewport);
    document.addEventListener("visibilitychange", onVisibility);
    viewport.addEventListener("scroll", onScroll, { passive: true });
    viewport.addEventListener("focusin", onFocus);
    viewport.addEventListener("focusout", onBlur);
    measure();

    return () => {
      stop();
      controls.current = null;
      resize.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      viewport.removeEventListener("scroll", onScroll);
      viewport.removeEventListener("focusin", onFocus);
      viewport.removeEventListener("focusout", onBlur);
    };
  }, []);

  function pointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (!scrollable || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, moved: false };
    controls.current?.hold();
  }

  function pointerMove(event: ReactPointerEvent<HTMLElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    if (!active.moved) {
      const horizontal = Math.abs(event.clientX - active.startX);
      const vertical = Math.abs(event.clientY - active.startY);
      if (event.pointerType === "touch" && vertical >= DRAG_THRESHOLD && vertical > horizontal) {
        finishDrag(event);
        return;
      }
      if (horizontal < DRAG_THRESHOLD) return;
      active.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.classList.add(styles.dragging);
    }
    controls.current?.dragBy(event.clientX - active.lastX);
    active.lastX = event.clientX;
  }

  function finishDrag(event: ReactPointerEvent<HTMLElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    suppressClick.current = active.moved && event.type === "pointerup";
    drag.current = null;
    event.currentTarget.classList.remove(styles.dragging);
    controls.current?.release(event.pointerType === "touch" ? 400 : 0);
  }

  return (
    <nav ref={viewportRef} id="collection-rail" className={styles.viewport} aria-label="Geological collections"
      aria-describedby={scrollable ? "collection-rail-instructions" : undefined}
      tabIndex={scrollable ? 0 : undefined}
      onKeyDown={(event) => {
        if (!scrollable || !["ArrowLeft", "ArrowRight"].includes(event.key) || event.altKey || event.metaKey) return;
        event.preventDefault();
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        controls.current?.move((event.key === "ArrowRight") === rtl ? -1 : 1);
      }}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={(event) => { if (event.target === event.currentTarget) finishDrag(event); }}
      onPointerLeave={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) finishDrag(event); }}
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        if (event.detail > 0 && suppressClick.current) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      {scrollable && <span id="collection-rail-instructions" className="sr-only">
        Drag or use the left and right arrow keys to browse. Movement pauses while the carousel has keyboard focus.
      </span>}
      <div className={styles.track}>
        {[-1, 0, 1].map((copy) => (
          <div ref={copy === 0 ? groupRef : undefined}
            className={copy ? `${styles.group} ${styles.duplicate}` : styles.group} key={copy} aria-hidden={copy ? true : undefined}>
            {categories.map((item) => (
              <CatalogueCard key={item.slug} href={`/explore/${item.slug}`} title={item.name} summary={item.description}
                image={item.image} imageSizes="(max-width: 680px) 265px, (max-width: 1200px) 28vw, 340px"
                action="Open collection" duplicate={copy !== 0} showImageFallback
                badge={<NeoBadge className={styles.countBadge}>{item.recordCount} {item.recordCount === 1 ? "record" : "records"}</NeoBadge>} />
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
