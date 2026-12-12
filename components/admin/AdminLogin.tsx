"use client";

import { useState } from "react";
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import Icon, { StudioMark } from "./Icon";

type Step = { kind: "register"; options: PublicKeyCredentialCreationOptionsJSON } |
  { kind: "verify"; options: PublicKeyCredentialRequestOptionsJSON };

export default function AdminLogin({ configured }: { configured: boolean }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<Step | null>(null);

  function reset() {
    setStep(null);
    setPassword("");
    setShowPassword(false);
    setMessage("");
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !configured) return;
    if (!browserSupportsWebAuthn()) {
      setMessage("Open this page in a browser with passkey support.");
      return;
    }
    setLoading(true);
    setMessage("");

    let body: object = { username, password };
    if (step) {
      try {
        const credential = step.kind === "register"
          ? await startRegistration({ optionsJSON: step.options })
          : await startAuthentication({ optionsJSON: step.options });
        body = { credential };
      } catch {
        setMessage("Device verification didn't finish. Try again or return to sign-in.");
        setLoading(false);
        return;
      }
    }
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as { ok: boolean; message?: string; step?: Step };
      if (!response.ok || !result.ok) {
        if (step) reset();
        setMessage(result.message || "Login failed");
        setLoading(false);
        return;
      }

      setPassword("");
      setShowPassword(false);
      if (result.step) {
        setStep(result.step);
        setLoading(false);
        return;
      }
      const session = await fetch("/api/admin/session", { cache: "no-store" });
      if (!session.ok || !(await session.json()).authenticated) {
        reset();
        setMessage("Your browser did not keep the session. Allow cookies for this site and try again.");
        setLoading(false);
        return;
      }
      window.location.reload();
    } catch {
      setMessage("Unable to sign in. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <main className="wm-login">
      <div className="wm-landscape">
        <StudioMark />
        <p>Involve. Solve. Evolve.</p>
      </div>
      <div className="wm-access">
        <a className="wm-return" href="/"><Icon name="back" size={16} /> Back to website</a>
        <form method="post" action="/api/admin/login" onSubmit={onSubmit} aria-busy={loading}>
          <div className="wm-kicker">Studio admin</div>
          {step ? <div aria-live="polite">
            <h1>{step.kind === "register" ? "Create a passkey" : "Verify your identity"}</h1>
            <p>{step.kind === "register"
              ? "Save your passkey on a trusted device or in your password manager. You'll need it with your password to sign in."
              : "Use your saved WowMindz passkey to complete sign-in."}</p>
          </div> : <>
            <h1>Welcome back</h1>
            <p>Sign in with your password and passkey.</p>
            <label htmlFor="wm-username">Username</label>
            <div className="wm-credential">
              <Icon name="user" />
              <input id="wm-username" name="username" autoComplete="username" autoCapitalize="none"
                disabled={!configured || loading} maxLength={128} spellCheck={false}
                placeholder="Enter your username" value={username} onChange={(event) => setUsername(event.target.value)} required />
            </div>
            <label htmlFor="wm-password">Password</label>
            <div className="wm-credential">
              <Icon name="lock" />
              <input id="wm-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password"
                disabled={!configured || loading} maxLength={512}
                placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" disabled={!configured || loading} className="wm-icon" aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}>
                <Icon name={showPassword ? "hide" : "eye"} size={20} />
              </button>
            </div>
          </>}
          {!configured && <p className="wm-error" role="alert">Sign-in is unavailable. Contact the site owner.</p>}
          {message && <p className="wm-error" role="alert">{message}</p>}
          <button type="submit" className="wm-btn primary" disabled={!configured || loading}>
            {loading ? "Verifying..." : !step ? "Continue" : step.kind === "register" ? "Create passkey" : "Use passkey"} <Icon name="arrow" />
          </button>
          {step && <button type="button" disabled={loading} className="wm-link wm-passkey-back" onClick={reset}>
            <Icon name="back" size={16} /> Back to sign-in
          </button>}
        </form>
      </div>
    </main>
  );
}
