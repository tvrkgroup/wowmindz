import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";

// Run after next build. Only use a loopback server and generated test settings.
const random = () => randomBytes(32).toString("hex");
const account = { username: "local-qa", password: random() };
const secret = random();
const oldPassword = random();
let base;
let app;
let server;

before(async () => {
  app = next({ dev: false });
  await app.prepare();
  Object.assign(process.env, {
    ADMIN_USERNAME: account.username,
    ADMIN_PASSWORD: account.password,
    ADMIN_PASSWORDS: oldPassword,
    ADMIN_SESSION_SECRET: secret,
  });
  server = createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  server?.close();
  await app?.close();
});

function post(path, body, headers = {}) {
  return fetch(base + "/api/admin/" + path, {
    method: "POST",
    headers: { origin: base.replace("http:", "https:"), "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function authenticated(cookie) {
  const response = await fetch(base + "/api/admin/session", { headers: { cookie } });
  assert.equal(response.status, 200);
  return (await response.json()).authenticated;
}

test("missing or weak settings disable sign-in, even with a legacy secret", async () => {
  process.env.AUTH_SECRET = random();
  for (const [key, value] of [
    ["ADMIN_USERNAME", ""], ["ADMIN_PASSWORD", ""], ["ADMIN_PASSWORD", "short"],
    ["ADMIN_SESSION_SECRET", ""], ["ADMIN_SESSION_SECRET", "short"],
    ["ADMIN_SESSION_SECRET", account.password],
  ]) {
    const previous = process.env[key];
    try {
      process.env[key] = value;
      const response = await post("login", account);
      assert.equal(response.status, 503);
      assert.equal(response.headers.has("set-cookie"), false);
    } finally {
      process.env[key] = previous;
    }
  }
});

test("only same-origin JSON requests with the configured credentials sign in", async () => {
  assert.equal((await post("login", account, { origin: "https://other.example" })).status, 403);
  assert.equal((await post("login", account, { "sec-fetch-site": "same-site" })).status, 403);
  assert.equal((await post("login", account, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post("login", { password: [] })).status, 400);
  for (const wrong of [{ username: "other" }, { password: oldPassword }, { password: account.password + " " }]) {
    const response = await post("login", { ...account, ...wrong });
    assert.equal(response.status, 401);
    assert.equal(response.headers.has("set-cookie"), false);
  }
});

test("sessions expire, reject modification and rotation, and clear on sign-out", async () => {
  const response = await post("login", account);
  assert.equal(response.status, 200);
  const header = response.headers.get("set-cookie");
  for (const part of ["__Host-wm_admin=", "HttpOnly", "Secure", "SameSite=strict", "Max-Age=7200"]) {
    assert.ok(header.toLowerCase().includes(part.toLowerCase()), "missing " + part);
  }
  const cookie = header.split(";")[0];
  assert.equal(await authenticated(cookie), true);
  assert.equal(await authenticated(cookie + ".extra"), false);
  assert.equal(await authenticated(cookie.slice(0, -1) + (cookie.endsWith("A") ? "B" : "A")), false);
  for (const key of ["ADMIN_USERNAME", "ADMIN_PASSWORD", "ADMIN_SESSION_SECRET"]) {
    const previous = process.env[key];
    try {
      process.env[key] = random();
      assert.equal(await authenticated(cookie), false);
    } finally {
      process.env[key] = previous;
    }
  }
  const now = Date.now;
  try {
    Date.now = () => now() + 7201000;
    assert.equal(await authenticated(cookie), false);
  } finally {
    Date.now = now;
  }
  const forbidden = await post("logout", {}, { cookie, origin: "https://other.example" });
  assert.equal(forbidden.status, 403);
  const logout = await post("logout", {}, { cookie });
  assert.equal(logout.status, 200);
  assert.ok(logout.headers.get("set-cookie").includes("Max-Age=0"));
});

test("all admin mutations require a same-origin authenticated request", async () => {
  for (const [method, path] of [
    ["PUT", "config"], ["POST", "config/reset"], ["POST", "upload-logo"],
    ["POST", "upload-file"], ["DELETE", "site-files/test"],
  ]) {
    const url = base + "/api/admin/" + path;
    assert.equal((await fetch(url, { method })).status, 403);
    const headers = { origin: base.replace("http:", "https:") };
    assert.equal((await fetch(url, { method, headers })).status, 401);
  }
});

test("consecutive failures trigger a temporary cooldown", async () => {
  for (let i = 0; i < 6; i++) {
    assert.equal((await post("login", { ...account, password: oldPassword })).status, 401);
  }
  const blocked = await post("login", account);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});
