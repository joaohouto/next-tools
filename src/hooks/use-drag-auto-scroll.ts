"use client";

import { useEffect, useRef } from "react";

const EDGE_SIZE = 100; // px from top/bottom of viewport
const MAX_SPEED = 18;  // max px per frame (~60fps)

export function useDragAutoScroll(
  isDragging: boolean,
  onHoverIndex?: (index: number) => void,
  onWindowDrop?: () => void,
) {
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const onHoverRef = useRef(onHoverIndex);
  onHoverRef.current = onHoverIndex;
  const onDropRef = useRef(onWindowDrop);
  onDropRef.current = onWindowDrop;

  useEffect(() => {
    if (!isDragging) {
      pointerRef.current = null;
      return;
    }

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleDrop = (e: DragEvent) => {
      if (onDropRef.current) {
        e.preventDefault();
        onDropRef.current();
      }
    };

    let rafId: number;
    const tick = () => {
      const pos = pointerRef.current;
      if (pos) {
        const { x, y } = pos;
        const vh = window.innerHeight;
        let delta = 0;

        if (y < EDGE_SIZE) {
          const intensity = Math.min(1, (EDGE_SIZE - y) / EDGE_SIZE);
          delta = -Math.ceil(intensity * intensity * MAX_SPEED);
        } else if (y > vh - EDGE_SIZE) {
          const intensity = Math.min(1, (y - (vh - EDGE_SIZE)) / EDGE_SIZE);
          delta = Math.ceil(intensity * intensity * MAX_SPEED);
        }

        if (delta !== 0) {
          window.scrollBy(0, delta);
          if (onHoverRef.current) {
            const el = document
              .elementFromPoint(x, y)
              ?.closest<HTMLElement>("[data-drag-index]");
            if (el?.dataset.dragIndex !== undefined) {
              const idx = Number(el.dataset.dragIndex);
              if (!Number.isNaN(idx)) onHoverRef.current(idx);
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
      cancelAnimationFrame(rafId);
    };
  }, [isDragging]);
}
