"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSiteConfig } from "@/components/SiteConfigProvider";
import { getPrimaryNavigation } from "@/config/page-registry";
import { brandLogo } from "@/config/template-config";
import Arrow from "./Arrow";

function formatPhoneForHref(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

function splitHeaderName(name: string) {
  const cleaned = name.trim().replace(/\s+/g, " ");
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length <= 2) {
    return {
      lineOne: words[0] || "WowMindz",
      lineTwo: words[1] || "Technologies",
    };
  }

  const middle = Math.ceil(words.length / 2);
  return {
    lineOne: words.slice(0, middle).join(" "),
    lineTwo: words.slice(middle).join(" "),
  };
}

const safeFallback = {
  lineOne: "WowMindz",
  lineTwo: "Technologies",
};

function isActiveRoute(pathname: string, href: string) {
  if (href === "/services" && pathname.startsWith("/projects/")) return true;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const config = useSiteConfig();
  const safeLinks = getPrimaryNavigation(config);
  const products = safeLinks.some(link => link.key === "academics") ? "/#products" : "/#donna-desk";
  const contact = safeLinks.find((link) => link.key === "contact");
  const nameLines = config.schoolNameShort
    ? splitHeaderName(config.schoolNameShort)
    : safeFallback;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const shell = document.querySelector<HTMLElement>(".site-shell");
    const wasInert = shell?.inert ?? false;
    document.body.style.overflow = "hidden";
    document.body.classList.add("menu-open");
    if (shell) shell.inert = true;
    const focusFrame = requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLButtonElement>(".mobile-menu-close")?.focus({ preventScroll: true });
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const items = panelRef.current?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)");
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove("menu-open");
      if (shell) shell.inert = wasInert;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 861px)");
    const onChange = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const mobileMenu = (
    <div id="mobile-menu" className={`mobile-menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <button
        type="button"
        className="mobile-menu-backdrop"
        aria-label="Close mobile menu"
        onClick={() => setOpen(false)}
        tabIndex={-1}
      />
      <aside ref={panelRef} className="mobile-menu-panel" role="dialog" aria-modal="true" aria-label="Mobile navigation">
        <div className="mobile-menu-head">
          <div className="mobile-menu-brand">
            <img className="logo-image" src={brandLogo(config.logoPath)} alt="" />
            <div className="logo-text">
              <strong>{nameLines.lineOne}</strong>
              <span>{nameLines.lineTwo}</span>
            </div>
          </div>
          <button className="mobile-menu-close" type="button" aria-label="Close menu" onClick={() => setOpen(false)}>
            <span />
            <span />
          </button>
        </div>
        <nav className="mobile-menu-links" aria-label="Mobile links">
          {safeLinks.map((link, index) => (
            <Link
              key={link.key}
              href={link.href}
              aria-current={isActiveRoute(pathname, link.href) ? "page" : undefined}
              className={isActiveRoute(pathname, link.href) ? "is-active" : ""}
              style={{ ["--item-index" as string]: String(index) }}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link href={products} className={pathname === "/lexament" || pathname === "/campuslexa" ? "is-active" : undefined} onClick={() => setOpen(false)}
            style={{ ["--item-index" as string]: String(safeLinks.length) }}>
            Products
          </Link>
        </nav>
        <div className="mobile-menu-meta">
          <p>{config.tagline}</p>
          <a href={`tel:${formatPhoneForHref(config.contactPhone)}`}>{config.contactPhone}</a>
        </div>
      </aside>
    </div>
  );

  return (
    <>
      <header className="nav-shell">
        <div className="container nav-bar">
          <Link href="/" className="logo">
            <img className="logo-image" src={brandLogo(config.logoPath)} alt="" />
            <span className="logo-text">
              <strong>{nameLines.lineOne}</strong>
              <span>{nameLines.lineTwo}</span>
            </span>
          </Link>
          <nav className="nav-links" aria-label="Main navigation">
            {safeLinks.filter((link) => link.key !== "contact").map((link) => (
              <Link
                key={link.key}
                href={link.href}
                aria-current={isActiveRoute(pathname, link.href) ? "page" : undefined}
                className={isActiveRoute(pathname, link.href) ? "is-active" : ""}
              >
                {link.label}
              </Link>
            ))}
            <Link href={products} className={pathname === "/lexament" || pathname === "/campuslexa" ? "is-active" : undefined}>Products</Link>
          </nav>
          <div className="nav-actions">
            {contact && (
              <Link href={contact.href} className="button secondary nav-contact-button"
                aria-current={pathname === contact.href ? "page" : undefined}>
                Contact Us <Arrow direction="up-right" />
              </Link>
            )}
          </div>
          <button
            className={`nav-toggle ${open ? "is-open" : ""}`}
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((current) => !current)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>
      {mounted ? createPortal(mobileMenu, document.body) : null}
    </>
  );
}
