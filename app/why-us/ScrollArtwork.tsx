"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function ScrollArtwork({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const art = ref.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let distance = 1;

    function draw() {
      frame = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / distance));
      const eased = progress * progress * (3 - 2 * progress);
      art.style.setProperty("--assembly", eased.toFixed(4));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function measure() {
      const bounds = art.getBoundingClientRect();
      distance = Math.max(1, window.scrollY + bounds.top + bounds.height * 0.22);
      schedule();
    }
    const observer = new ResizeObserver(measure);
    function stop() {
      window.removeEventListener("scroll", schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      art.style.removeProperty("--assembly");
    }
    function update() {
      stop();
      if (reduced.matches) return;
      observer.observe(art.parentElement!);
      window.addEventListener("scroll", schedule, { passive: true });
      measure();
    }
    update();
    reduced.addEventListener("change", update);
    return () => {
      reduced.removeEventListener("change", update);
      stop();
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}
