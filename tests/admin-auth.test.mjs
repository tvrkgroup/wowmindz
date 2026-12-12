import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";

// Run after next build. Only use a loopback server and generated test settings.
const random = () => randomBytes(32).toString("hex");
const account = { username: "local-qa", password: random() };
const secret = random();
const oldPassword = random();
const host = "www.wowmindz.com";
const origin = "https://" + host;
const fetchLocal = globalThis.fetch;
let saved = null;
let revision = 0;
let unavailable = false;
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
    FIREBASE_DB_URL: "https://fixture.firebaseio.com",
    FIREBASE_DB_SECRET: random(),
  });
  // Simulate the production Host header and Firebase conditional writes, strictly offline.
  const handle = app.getRequestHandler();
  server = createServer((req, res) => {
    req.headers.host = host;
    return handle(req, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith(base + "/")) return fetchLocal(url, opts);
    if (new URL(url).hostname !== "fixture.firebaseio.com" || unavailable) return new Response(null, { status: 503 });
    if (opts.method === "PUT") {
      if (opts.headers["if-match"] !== String(revision)) return new Response(null, { status: 412 });
      saved = JSON.parse(opts.body);
      revision++;
    }
    return Response.json(saved, { headers: { etag: String(revision) } });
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

// A disposable WebAuthn test credential with ES256 and no attestation.
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const { x, y } = publicKey.export({ format: "jwk" });
const id = randomBytes(32);
const hash = bytes => createHash("sha256").update(bytes).digest();
const b64 = bytes => Buffer.from(bytes).toString("base64url");
function deviceResponse({ kind, options }) {
  const create = kind === "register";
  const clientData = Buffer.from(JSON.stringify({
    type: create ? "webauthn.create" : "webauthn.get", origin, challenge: options.challenge,
  }));
  const response = { clientDataJSON: b64(clientData) };
  const authData = Buffer.concat([hash(host), Buffer.from([create ? 0x45 : 0x05, 0, 0, 0, 0])]);
  if (create) {
    const cose = isoCBOR.encode(new Map([
      [1, 2], [3, -7], [-1, 1], [-2, Buffer.from(x, "base64url")], [-3, Buffer.from(y, "base64url")],
    ]));
    const data = Buffer.concat([authData, Buffer.alloc(16), Buffer.from([0, id.length]), id, cose]);
    response.attestationObject = b64(isoCBOR.encode(new Map([
      ["fmt", "none"], ["authData", data], ["attStmt", new Map()],
    ])));
  } else {
    response.authenticatorData = b64(authData);
    response.signature = b64(sign("sha256", Buffer.concat([authData, hash(clientData)]), privateKey));
  }
  return { credential: { type: "public-key", id: b64(id), rawId: b64(id), response, clientExtensionResults: {} } };
}

async function begin(kind) {
  const response = await post("login", account);
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  assert.ok(cookie.startsWith("__Host-wm_challenge="));
  assert.equal(await authenticated(cookie), false);
  const { step } = await response.json();
  assert.equal(step.kind, kind);
  return { cookie, body: deviceResponse(step) };
}

test("without storage a correct password cannot start enrollment or create a session", async () => {
  unavailable = true;
  try {
    const response = await post("login", account);
    assert.equal(response.status, 503);
    assert.equal(response.headers.has("set-cookie"), false);
  } finally { unavailable = false; }
});

test("passkey enrollment and login require the same browser, a fresh challenge and a valid signature", async () => {
  const setup = await begin("register");
  assert.equal((await post("login", setup.body)).status, 401);
  assert.equal((await post("login", setup.body, { cookie: setup.cookie })).status, 200);
  assert.equal((await post("login", setup.body, { cookie: setup.cookie })).status, 401);
  const { body, cookie } = await begin("verify");
  assert.equal((await post("login", setup.body, { cookie })).status, 401);
  const invalid = structuredClone(body);
  invalid.credential.response.signature = random();
  assert.equal((await post("login", invalid, { cookie })).status, 401);
  const now = Date.now;
  try {
    Date.now = () => now() + 121000;
    assert.equal((await post("login", body, { cookie })).status, 401);
  } finally { Date.now = now; }
});

test("sessions expire, reject modification and rotation, and clear on sign-out", async () => {
  const step = await begin("verify");
  const finish = () => post("login", step.body, { cookie: step.cookie });
  const responses = await Promise.all([finish(), finish()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  const header = responses.find(r => r.ok).headers.getSetCookie().find(c => c.startsWith("__Host-wm_admin="));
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
    const headers = { origin };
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
