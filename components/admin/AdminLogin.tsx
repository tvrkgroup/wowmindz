"use client";

import { useState } from "react";
import Icon, { StudioMark } from "./Icon";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = (await response.json()) as { ok: boolean; message?: string };
      if (!response.ok || !result.ok) {
        setMessage(result.message || "Login failed");
        setLoading(false);
        return;
      }

      // A forwarding frame cannot keep the app's first-party session.
      if (window.top && window.top !== window.self) {
        window.top.location.href = window.location.href;
      } else {
        window.location.reload();
      }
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
        <form onSubmit={onSubmit} aria-busy={loading}>
          <div className="wm-kicker">Studio admin</div>
          <h1>Welcome back</h1>
          <p>Sign in to manage the WowMindz website.</p>
          <label htmlFor="wm-username">Username</label>
          <div className="wm-credential">
            <Icon name="user" />
            <input id="wm-username" name="username" autoComplete="username" autoCapitalize="none"
              placeholder="Enter your username" value={username} onChange={(event) => setUsername(event.target.value)} required />
          </div>
          <label htmlFor="wm-password">Password</label>
          <div className="wm-credential">
            <Icon name="lock" />
            <input id="wm-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password"
              placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="button" className="wm-icon" aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}>
              <Icon name={showPassword ? "hide" : "eye"} size={20} />
            </button>
          </div>
          {message && <p className="wm-error" role="alert">{message}</p>}
          <button type="submit" className="wm-btn primary" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"} <Icon name="arrow" />
          </button>
        </form>
      </div>
    </main>
  );
}
