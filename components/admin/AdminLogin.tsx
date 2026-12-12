"use client";

import { useState } from "react";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    <section className="section">
      <div className="container">
        <div className="card admin-login-card">
          <p className="eyebrow">Secure Access</p>
          <h1>Website Dashboard Login</h1>
          <p>Use your admin credentials to manage website content and settings.</p>
          <form onSubmit={onSubmit} className="admin-login-form">
            <label>
              Username
              <input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button type="submit" className="button" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
          {message ? <p className="admin-error" role="alert">{message}</p> : null}
        </div>
      </div>
    </section>
  );
}
