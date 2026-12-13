"use client";

import Script from "next/script";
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
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [turnstileToken, setToken] = useState("");
  const widget = useRef<HTMLDivElement>(null);
  const resetVerification = useRef<() => void>();
  const trap = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!siteKey || !ready || !widget.current) return;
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
        size: widget.current.clientWidth < 300 ? "compact" : "flexible",
        "response-field": false,
        "before-interactive-callback": () => setInteractive(true),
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
        resetVerification.current = undefined;
        api.remove(id);
      };
    } catch {
      fail();
    }
  }, [ready, siteKey]);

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
          <div className="inquiry-verification" data-interactive={interactive} ref={widget} />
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
