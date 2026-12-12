"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function SurfaceMotion() {
  const pathname = usePathname();

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const surfaces = document.querySelectorAll<HTMLElement>(
      ".card, .info-card, .projects-card, .article-preview-card, [data-interactive-surface], [data-reveal], [data-flow] h2, .article-content, .contact-methods, .article-hero-image",
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const element = entry.target as HTMLElement;
          element.dataset.inView = String(entry.isIntersecting);
          if (!entry.isIntersecting || element.dataset.entered) return;
          element.dataset.entered = "true";
          if (reducedMotion.matches || pathname.startsWith("/admin") || element.matches(":focus-within")) return;
          const index = Array.from(element.parentElement?.children ?? []).indexOf(element);
          const timing = { duration: 620, delay: Math.min(index, 3) * 65, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" } as const;
          if (element.dataset.reveal === "project") {
            element.animate([{ opacity: 0.55, scale: 0.96 }, { opacity: 1, scale: 1 }], timing);
          } else if (element.closest(".process")) {
            element.animate([{ opacity: 0.6, translate: "-18px 0" }, { opacity: 1, translate: "0 0" }], timing);
          } else if (pathname === "/") {
            element.animate([{ opacity: 0.55, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], timing);
          } else if (!element.dataset.reveal) {
            element.animate([{ opacity: 0.7 }, { opacity: 1 }], timing);
          }
        });
      },
    );
    surfaces.forEach((surface) => observer.observe(surface));

    let currentAnimation: Animation | undefined;
    const onAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        reducedMotion.matches
      )
        return;
      const anchor = (event.target as Element).closest<HTMLAnchorElement>(
        'a[href*="#"]',
      );
      if (!anchor || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (
        url.origin !== location.origin ||
        url.pathname !== location.pathname ||
        url.search !== location.search ||
        !url.hash
      )
        return;
      let id: string;
      try {
        id = decodeURIComponent(url.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (!target || id === "top") return;
      // Keep native anchor navigation, history, and smooth scrolling intact.
      const heading = target.querySelector<HTMLElement>("h2, h3") || target;
      currentAnimation?.cancel();
      currentAnimation = heading.animate(
        [
          { opacity: 1, transform: "translateY(0)" },
          { opacity: 0.8, transform: "translateY(3px)", offset: 0.25 },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 1100, easing: "ease-out" },
      );
    };
    document.addEventListener("click", onAnchorClick);
    return () => {
      observer.disconnect();
      surfaces.forEach((surface) => {
        delete surface.dataset.inView;
        delete surface.dataset.entered;
      });
      document.removeEventListener("click", onAnchorClick);
      currentAnimation?.cancel();
    };
  }, [pathname]);

  return null;
}
