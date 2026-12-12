"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import Icon, { StudioMark } from "./Icon";

type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(element: HTMLElement, options: {
    theme: "outline"; size: "large"; shape: "pill"; width: number;
  }): void;
};

async function login(body: { action: "start" } | { credential: string }) {
  const response = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Sign-in failed. Please try again.");
  return result;
}

const loadError = "Couldn't load Google sign-in. Check your connection and allow accounts.google.com.";

export default function AdminLogin({ configured }: { configured: boolean }) {
  const button = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "verifying">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!configured || ready) return;
    const timer = window.setTimeout(() => setError(loadError), 15000);
    return () => window.clearTimeout(timer);
  }, [configured, ready]);

  useEffect(() => {
    const mount = button.current;
    if (!ready || !mount) return;
    const google = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google;
    if (!google?.accounts?.id) {
      setError(loadError);
      return;
    }
    const identity = google.accounts.id;
    let active = true;
    let observer: ResizeObserver | undefined;

    async function verify({ credential }: { credential: string }) {
      if (!active) return;
      setStatus("verifying");
      setError("");
      try {
        await login({ credential });
        const session = await fetch("/api/admin/session", { cache: "no-store" });
        if (!session.ok || !(await session.json()).authenticated) {
          setError("Allow cookies for this site, then reload and try again.");
          return;
        }
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
        setStatus("ready");
      }
    }

    login({ action: "start" }).then(({ clientId, nonce }) => {
      if (!active) return;
      identity.initialize({ client_id: clientId, nonce, callback: verify });
      let width = 0;
      const render = () => {
        const next = Math.min(400, mount.clientWidth);
        if (!next || next === width) return;
        width = next;
        mount.replaceChildren();
        identity.renderButton(mount, { theme: "outline", size: "large", shape: "pill", width });
      };
      render();
      observer = new ResizeObserver(render);
      observer.observe(mount);
      setError("");
      setStatus("ready");
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : loadError);
    });
    return () => {
      active = false;
      observer?.disconnect();
      mount.replaceChildren();
    };
  }, [ready]);

  return (
    <main className="wm-login">
      <div className="wm-landscape">
        <StudioMark />
        <p>Involve. Solve. Evolve.</p>
      </div>
      <div className="wm-access">
        <a className="wm-return" href="/"><Icon name="back" size={16} /> Back to website</a>
        <section className="wm-signin" aria-labelledby="wm-signin-title">
          <div className="wm-kicker">Studio admin</div>
          <h1 id="wm-signin-title">Welcome back</h1>
          <p>Use your authorized Google account to manage the WowMindz website.</p>
          {configured ? <>
            <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)}
              onError={() => setError(loadError)} />
            <div ref={button} className="wm-google" hidden={status !== "ready"} />
            {!error && status !== "ready" && <p role="status">
              {status === "verifying" ? "Verifying your account..." : "Loading Google sign-in..."}
            </p>}
            {error && <>
              <p className="wm-error" role="alert">{error}</p>
              <button type="button" className="wm-link" onClick={() => window.location.reload()}>
                <Icon name="refresh" size={16} /> Reload sign-in
              </button>
            </>}
          </> : <p className="wm-error" role="alert">Sign-in is unavailable. Contact the site owner.</p>}
        </section>
      </div>
    </main>
  );
}
