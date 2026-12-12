import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { SignJWT } from "jose";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";

// Run after next build. Only use a loopback server and generated test settings.
const random = () => randomBytes(32).toString("hex");
const clientId = "1234-offline.apps.googleusercontent.com";
const email = "test.owner@gmail.com";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const wrongKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const host = "www.wowmindz.com";
const origin = "https://" + host;
const fetchLocal = globalThis.fetch;
let unavailable = false;
let base;
let app;
let server;

before(async () => {
  app = next({ dev: false });
  await app.prepare();
  Object.assign(process.env, {
    ADMIN_GOOGLE_CLIENT_ID: clientId,
    ADMIN_GOOGLE_EMAIL: email,
    ADMIN_SESSION_SECRET: random(),
    ADMIN_USERNAME: "old-admin",
    ADMIN_PASSWORD: random(),
    VERCEL: "1",
  });
  const handle = app.getRequestHandler();
  server = createServer((req, res) => {
    req.headers.host = host;
    return handle(req, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith(base + "/")) return fetchLocal(url, opts);
    if (String(url) !== "https://www.googleapis.com/oauth2/v3/certs" || unavailable) {
      return new Response(null, { status: 503 });
    }
    return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "fixture", alg: "RS256" }] });
  };
});

after(async () => {
  globalThis.fetch = fetchLocal;
  server?.close();
  await app?.close();
});

function post(path, body, headers = {}) {
  return fetch(base + "/api/admin/" + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function authenticated(cookie) {
  const response = await fetch(base + "/api/admin/session", { headers: { cookie } });
  assert.equal(response.status, 200);
  return (await response.json()).authenticated;
}

const start = () => post("login", { action: "start" });

async function begin() {
  const response = await start();
  assert.equal(response.status, 200);
  const { nonce, clientId: id } = await response.json();
  assert.equal(id, clientId);
  assert.ok(nonce);
  const header = response.headers.get("set-cookie");
  assert.match(header, /^__Host-wm_google=.*HttpOnly/i);
  const cookie = header.split(";")[0];
  assert.ok(!cookie.includes(nonce));
  assert.equal(await authenticated(cookie), false);
  return { cookie, nonce };
}

async function finish(step, claims = {}, key = privateKey, ip = "192.0.2.1") {
  const now = Math.floor(Date.now() / 1000);
  const credential = await new SignJWT({
    iss: "https://accounts.google.com", aud: clientId, sub: "123", iat: now, exp: now + 3600,
    email, email_verified: true, nonce: step.nonce, ...claims,
  }).setProtectedHeader({ alg: "RS256", kid: "fixture" }).sign(key);
  return post("login", { credential }, { cookie: step.cookie, "x-vercel-forwarded-for": ip });
}

test("missing or weak settings disable sign-in even if old passwords exist", async () => {
  for (const [key, value] of [
    ["ADMIN_GOOGLE_EMAIL", ""], ["ADMIN_GOOGLE_EMAIL", "all@example.org"],
    ["ADMIN_GOOGLE_CLIENT_ID", ""], ["ADMIN_GOOGLE_CLIENT_ID", "bad"],
    ["ADMIN_SESSION_SECRET", ""], ["ADMIN_SESSION_SECRET", "short"],
  ]) {
    const previous = process.env[key];
    try {
      process.env[key] = value;
      const response = await start();
      assert.equal(response.status, 503);
      assert.equal(response.headers.has("set-cookie"), false);
    } finally {
      process.env[key] = previous;
    }
  }
});

test("only same-origin Google JSON requests, no legacy credentials", async () => {
  for (const headers of [{ origin: "https://other.example" }, { "sec-fetch-site": "same-site" }]) {
    assert.equal((await post("login", { action: "start" }, headers)).status, 403);
  }
  assert.equal((await post("login", {}, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post("login", { username: "old-admin", password: process.env.ADMIN_PASSWORD })).status, 400);
  assert.equal((await post("login", { credential: { id: "old-passkey" } })).status, 400);
  assert.equal((await post("login", { email, email_verified: true })).status, 400);
});

test("Google key service failure cannot grant a session", async () => {
  unavailable = true;
  try {
    const response = await finish(await begin());
    assert.equal(response.status, 503);
    assert.equal(response.headers.has("set-cookie"), false);
  } finally { unavailable = false; }
});

test("only a valid Google signature for the expected audience and verified owner is accepted", async () => {
  const step = await begin();
  const now = Math.floor(Date.now() / 1000);
  const failures = [
    { email: "other@gmail.com" }, { email_verified: false }, { email_verified: "true" },
    { iss: "https://other.example" }, { aud: "other" }, { azp: "other" },
    { sub: "" }, { nonce: "unrelated" }, { exp: now - 60 }, { iat: now - 3600 },
  ];
  for (const [index, claims] of failures.entries()) {
    const response = await finish(step, claims, privateKey, "192.0.2." + (index + 2));
    assert.equal(response.status, 401);
    assert.equal(response.headers.has("set-cookie"), false);
  }
  assert.equal((await finish(step, {}, wrongKey)).status, 401);
});

test("a Google token is bound to the initiating browser and a fresh challenge", async () => {
  const step = await begin();
  assert.equal((await finish({ ...step, cookie: "" })).status, 401);
  assert.equal((await finish({ ...step, cookie: (await begin()).cookie })).status, 401);
  const now = Date.now;
  try {
    Date.now = () => now() + 601000;
    assert.equal((await finish(step)).status, 401);
  } finally { Date.now = now; }
});

test("sessions expire, reject modification and rotation, and clear on sign-out", async () => {
  const response = await finish(await begin(), { email: email.toUpperCase() });
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie();
  assert.ok(cookies.some(c => c.startsWith("__Host-wm_google=") && c.includes("Max-Age=0")));
  const header = cookies.find(c => c.startsWith("__Host-wm_admin="));
  for (const part of ["__Host-wm_admin=", "HttpOnly", "Secure", "SameSite=strict", "Max-Age=7200"]) {
    assert.ok(header.toLowerCase().includes(part.toLowerCase()), "missing " + part);
  }
  const cookie = header.split(";")[0];
  assert.equal(await authenticated(cookie), true);
  assert.equal(await authenticated(cookie + ".extra"), false);
  assert.equal(await authenticated(cookie.slice(0, -1) + (cookie.endsWith("A") ? "B" : "A")), false);
  for (const key of ["ADMIN_GOOGLE_CLIENT_ID", "ADMIN_GOOGLE_EMAIL", "ADMIN_SESSION_SECRET"]) {
    const previous = process.env[key];
    try {
      process.env[key] = key === "ADMIN_GOOGLE_EMAIL" ? "other@gmail.com"
        : key === "ADMIN_GOOGLE_CLIENT_ID" ? "1234-other.apps.googleusercontent.com" : random();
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
    const headers = { origin };
    assert.equal((await fetch(url, { method, headers })).status, 401);
  }
});

test("consecutive failures trigger a temporary cooldown", async () => {
  const step = await begin();
  const check = () => finish(step, { email_verified: false }, privateKey, "192.0.2.100");
  for (let i = 0; i < 6; i++) assert.equal((await check()).status, 401);
  const blocked = await check();
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});
