"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import styles from "./SectionFlow.module.css";

// Travel across the whitespace above each section, then down its outside edge.
// Measure only when the layout changes; scrolling updates the stroke, not the layout.
function connect(svg: SVGSVGElement) {
  const shell = svg.parentElement!;
  const footer = shell.querySelector("footer");
  const grid = footer?.querySelector(".container");
  if (!footer || !grid) return;

  const sections = Array.from(shell.querySelectorAll<HTMLElement>("[data-flow], .section:not(.article-detail)"));
  const contactForm = shell.querySelector(".contact-form-card");
  const source = shell.querySelector("[data-flow-start] svg");
  const track = svg.querySelector("path")!;
  const pulse = svg.querySelector("use")!;
  const tip = svg.querySelector("circle")!;
  const stops: { scroll: number; length: number }[] = [];
  let frame = 0;

  function draw() {
    frame = 0;
    const y = window.scrollY;
    const next = stops.findIndex((stop) => stop.scroll > y);
    const end = stops[next] ?? stops[stops.length - 1];
    const start = stops[next - 1] ?? end;
    const ratio = (y - start.scroll) / Math.max(1, end.scroll - start.scroll);
    const length = start.length + (end.length - start.length) * ratio;
    const point = track.getPointAtLength(length);
    pulse.style.strokeDashoffset = String(110 - length);
    tip.setAttribute("cx", String(point.x));
    tip.setAttribute("cy", String(point.y));
    svg.style.opacity = String(Math.min(1, Math.max(0, y / 55)));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const measure = () => {
    const { top, width } = shell.getBoundingClientRect();
    const margin = grid.getBoundingClientRect().left;
    const inset = Math.max(9, margin - Math.min(32, margin * 0.55));
    const footerY = footer.getBoundingClientRect().top - top;
    const origin = source?.getBoundingClientRect();
    const breaks = sections.map((section) => section.getBoundingClientRect().top - top + 20);
    // Contact has a gap between its columns only when they stack.
    if (contactForm && contactForm.previousElementSibling) {
      const previous = contactForm.previousElementSibling.getBoundingClientRect();
      const formTop = contactForm.getBoundingClientRect().top;
      if (formTop > previous.bottom) breaks.push((formTop + previous.bottom) / 2 - top);
    }
    const startY = origin ? origin.bottom - top + 5 : (breaks[0] ?? 176) - 36;
    const startX = origin ? origin.left + origin.width / 2 : width - inset;
    const maxScroll = Math.max(1, shell.offsetHeight - window.innerHeight);
    const radius = Math.min(26, margin * 0.6);
    let path = `M ${startX} ${startY}`;
    stops.length = 0;

    function stop(y: number) {
      track.setAttribute("d", path);
      stops.push({ scroll: Math.max(0, y), length: track.getTotalLength() });
    }

    // Give each horizontal pass its own interval, even on tall stacks of cards.
    const interval = maxScroll / (breaks.length + 1);
    const travel = Math.min(300, innerHeight * 0.34, width * 0.48, interval * 0.72);
    const turn = Math.min(48, interval * 0.25);
    stop(0);
    breaks.forEach((y, i) => {
      const sign = i % 2 ? 1 : -1;
      const x = sign > 0 ? width - inset : inset;
      const previousX = i === 0 ? startX : width - x;
      path += ` V ${y - radius} Q ${previousX} ${y} ${previousX + sign * radius} ${y}`;
      const latest = maxScroll - (breaks.length - i) * (travel + turn) - travel;
      const earliest = stops[stops.length - 1].scroll + turn;
      const entry = Math.min(latest, Math.max(earliest, y - innerHeight * 0.76));
      stop(entry);
      path += ` H ${x - sign * radius} Q ${x} ${y} ${x} ${y + radius}`;
      stop(entry + travel);
    });
    const right = breaks.length % 2 === 0;
    const x = right ? width - inset : inset;
    path += ` V ${footerY - radius} Q ${x} ${footerY} ${x + (right ? -radius : radius)} ${footerY}`;
    stop(maxScroll - travel);
    path += ` H ${right ? margin + 16 : width - margin - 16}`;
    stop(maxScroll);
    schedule();
  };

  const resize = new ResizeObserver(measure);
  [shell, ...sections, footer].forEach((element) => resize.observe(element));
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure);
  measure();
  return () => {
    resize.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", measure);
    cancelAnimationFrame(frame);
    track.removeAttribute("d");
    svg.style.opacity = "0";
  };
}

export default function SectionFlow() {
  const ref = useRef<SVGSVGElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disconnect: (() => void) | undefined;
    function update() {
      disconnect?.();
      if (!motion.matches && ref.current) disconnect = connect(ref.current);
    }
    update();
    motion.addEventListener("change", update);
    return () => {
      motion.removeEventListener("change", update);
      disconnect?.();
    };
  }, [pathname]);

  if (pathname.startsWith("/admin")) return null;
  return (
    <svg className={styles.flow} ref={ref} aria-hidden="true" focusable="false">
      <path id="studio-flow" />
      <use href="#studio-flow" />
      <circle r="3.5" />
    </svg>
  );
}
