"use client";

import Script from "next/script";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import CustomSelect from "./CustomSelect";
import Arrow from "./Arrow";

interface Turnstile {
  render: (element: HTMLElement, options: {
    sitekey: string;
    theme: "dark";
    appearance: "interaction-only";
    size: "compact" | "flexible";
    action: string;
    "response-field": boolean;
    callback: (token: string) => void;
    "before-interactive-callback": () => void;
    "after-interactive-callback": () => void;
    "error-callback": () => void;
    "expired-callback": () => void;
    "timeout-callback": () => void;
  }) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

export default function InquiryForm({ siteKey }: { siteKey: string | null }) {
  const [type, setType] = useState<"feedback" | "inquiry">("inquiry");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const search = useSearchParams();
  const [message, setMessage] = useState(search.get("product") === "lexa"
    ? "I’d like a walkthrough of Lexa for Mac and Windows. Please share the private preview details."
    : search.get("product") === "campuslexa"
    ? "I’d like to discuss setting up CampusLexa for our institution. Please share pricing and onboarding details."
    : search.get("product") === "lexament"
      ? "I’d like to discuss LexaMent for my team. We need help with "
      : "");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [widgetSize, setWidgetSize] = useState<"compact" | "flexible">();
  const [turnstileToken, setToken] = useState("");
  const widget = useRef<HTMLDivElement>(null);
  const resetVerification = useRef<() => void>();
  const trap = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const slot = widget.current;
    if (!siteKey || !slot) return;
    // Turnstile's flexible widget has a 300px minimum, even on narrow devices.
    const measure = () => setWidgetSize(slot.clientWidth < 300 ? "compact" : "flexible");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    return () => observer.disconnect();
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey || !ready || !widget.current || !widgetSize) return;
    const api = (window as Window & { turnstile?: Turnstile }).turnstile;
    if (!api) {
      setFailed(true);
      return;
    }
    const clear = () => setToken("");
    const fail = () => { clear(); setInteractive(false); setFailed(true); };
    try {
      const id = api.render(widget.current, {
        sitekey: siteKey,
        action: "inquiry",
        theme: "dark",
        appearance: "interaction-only",
        size: widgetSize,
        "response-field": false,
        "before-interactive-callback": () => { clear(); setFailed(false); setInteractive(true); },
        "after-interactive-callback": () => setInteractive(false),
        callback: token => { setInteractive(false); setFailed(false); setToken(token); },
        "expired-callback": clear,
        "timeout-callback": fail,
        "error-callback": fail,
      });
      resetVerification.current = () => {
        clear();
        setInteractive(false);
        setFailed(false);
        api.reset(id);
      };
      return () => {
        clear();
        setInteractive(false);
        resetVerification.current = undefined;
        api.remove(id);
      };
    } catch {
      fail();
    }
  }, [ready, siteKey, widgetSize]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !turnstileToken) return;
    setLoading(true);
    setStatus("");
    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, name, phone, email, message, website: trap.current?.value, turnstileToken }),
      });

      if (response.status === 429) {
        const seconds = Number(response.headers.get("Retry-After"));
        const minutes = Math.max(1, Math.ceil(seconds / 60) || 1);
        setStatus(`Too many attempts or a duplicate message. Please wait ${minutes} minute${minutes === 1 ? "" : "s"} before trying again.`);
        return;
      }
      const result = (await response.json()) as { ok: boolean; message?: string };
      if (!response.ok || !result.ok) {
        setStatus(result.message || "Submission failed");
        return;
      }

      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
      setStatus("Thank you. Your message has been received.");
    } catch {
      setStatus("Submission failed. Please try again.");
    } finally {
      setLoading(false);
      resetVerification.current?.();
    }
  }

  return (
    <form className="inquiry-form" method="post" action="/api/inquiry" onSubmit={onSubmit}>
      <input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" hidden />
      <label>
        Message type
        <CustomSelect
          ariaLabel="Message type"
          value={type}
          onChange={(value) => setType(value === "feedback" ? "feedback" : "inquiry")}
          options={[
            { value: "inquiry", label: "Project inquiry" },
            { value: "feedback", label: "Feedback" },
          ]}
        />
      </label>
      <label>
        Name
        <input autoComplete="name" placeholder="Your full name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <label>
        Phone
        <input type="tel" autoComplete="tel" placeholder="Your phone number" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} required />
      </label>
      <label>
        Email (optional)
        <input type="email" autoComplete="email" placeholder="you@company.com" maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>
        Message
        <textarea rows={4} placeholder="How can we help?" maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} required />
      </label>
      {siteKey && (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            onReady={() => setReady(true)} onError={() => setFailed(true)} />
          <div className="inquiry-verification" data-interactive={interactive}
            role={interactive ? "group" : undefined} aria-label={interactive ? "Security check" : undefined}>
            <div className="verification-intro" aria-live="polite">
              {interactive && (
                <>
                  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2 3.8 5.4v5.2c0 5.3 3.4 9 8.2 11.4 4.8-2.4 8.2-6.1 8.2-11.4V5.4L12 2Z" />
                    <circle cx="12" cy="10.5" r="1.6" />
                    <path d="M12 12.1V15" />
                  </svg>
                  <div>
                    <strong>Security check</strong>
                    <span>Check the box to continue.</span>
                  </div>
                </>
              )}
            </div>
            <div className="verification-slot" ref={widget} />
          </div>
        </>
      )}
      {(!siteKey || failed) && (
        <p role="alert">
          Verification unavailable.{" "}
          {resetVerification.current
            ? <button type="button" onClick={resetVerification.current}>Try again</button>
            : "Please contact us by email or phone."}
        </p>
      )}
      <button type="submit" className="button" disabled={loading || !turnstileToken} aria-busy={loading}>
        {loading ? "Sending..." : "Send message"} <Arrow />
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
