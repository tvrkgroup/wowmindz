import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import next from "next";

// Exercise the built route over loopback. Never contact the real widget, inbox or mailer.
const host = "www.wowmindz.com";
const origin = "https://" + host;
const realFetch = globalThis.fetch;
const fixture = {
  type: "inquiry", phone: "202-555-0142", name: "Test Visitor",
  message: "I need a website for a bakery.", turnstileToken: "fixture",
};
let app, server, endpoint;
let inbox, checks, notifications, conflict, mailOffline, storeOffline;

before(async () => {
  app = next({ dev: false });
  await app.prepare();
  Object.assign(process.env, {
    VERCEL: "1",
    TURNSTILE_SITE_KEY: "fixture-site",
    TURNSTILE_SECRET_KEY: "fixture-secret",
    FIREBASE_CREDENTIALS: "https://inbox.invalid|fixture-db",
    INQUIRY_NOTIFY_TO: "to@example.invalid",
    INQUIRY_FROM_EMAIL: "from@example.invalid",
    RESEND_API_KEY: "fixture-mail",
  });
  const handle = app.getRequestHandler();
  server = createServer((req, res) => {
    req.headers.host = host;
    return handle(req, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  endpoint = "http://127.0.0.1:" + server.address().port + "/api/inquiry";
  globalThis.fetch = async (url, opts) => {
    if (String(url) === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      checks++;
      const body = new URLSearchParams(opts.body);
      assert.equal(body.get("secret"), "fixture-secret");
      const token = body.get("response");
      if (token === "unavailable") throw new Error("Offline");
      return Response.json({
        success: token !== "expired",
        hostname: token === "wrong-host" ? "other.invalid" : host,
        action: token === "wrong-action" ? "other" : "inquiry",
      });
    }
    if (String(url) === "https://inbox.invalid/inquiries.json?auth=fixture-db") {
      if (storeOffline) return new Response(null, { status: 500 });
      const headers = new Headers(opts.headers);
      const etag = '"' + inbox.length + '"';
      if (opts.method !== "PUT") {
        assert.equal(headers.get("x-firebase-etag"), "true");
        return Response.json(inbox.length ? inbox : null, { headers: { etag } });
      }
      assert.equal(headers.get("if-match"), etag);
      const updated = JSON.parse(opts.body);
      if (conflict) {
        conflict = false;
        inbox.unshift({ ...updated[0], id: "another-request" });
        return new Response(null, { status: 412 });
      }
      inbox = updated;
      return Response.json(null);
    }
    if (String(url) === "https://api.resend.com/emails") {
      notifications++;
      if (mailOffline) throw new Error("Offline");
      return Response.json({ id: "sent" });
    }
    throw new Error("Unexpected external call");
  };
});

beforeEach(() => {
  inbox = [];
  notifications = checks = 0;
  conflict = mailOffline = storeOffline = false;
});

after(async () => {
  globalThis.fetch = realFetch;
  server?.close();
  await app?.close();
});

const post = (fields = {}, headers = {}) => realFetch(endpoint, {
  method: "POST", headers: { origin, "content-type": "application/json", ...headers },
  body: JSON.stringify({ ...fixture, ...fields }),
});

test("cross-site requests, traps, malformed data and tokenless submissions stop before verification", async () => {
  assert.equal((await post({}, { origin: "https://example.invalid" })).status, 403);
  assert.equal((await post({}, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post({ message: "a".repeat(17_000) })).status, 413);
  for (const fields of [{ website: "bot" }, { message: "XtVsRyNlMpWhZsTkJz" },
    { name: [] }, { phone: "000" }, { email: "not an email" }, { message: " " }]) {
    assert.equal((await post(fields)).status, 400);
  }
  for (const turnstileToken of ["", undefined, "a".repeat(2049)]) {
    assert.equal((await post({ turnstileToken })).status, 403);
  }
  assert.deepEqual([checks, inbox.length, notifications], [0, 0, 0]);
});

test("Turnstile is mandatory and bound to the inquiry action and canonical hostname", async () => {
  for (const turnstileToken of ["expired", "wrong-host", "wrong-action"]) {
    assert.equal((await post({ turnstileToken })).status, 403);
  }
  assert.equal((await post({ turnstileToken: "unavailable" })).status, 503);
  const secret = process.env.TURNSTILE_SECRET_KEY;
  try {
    process.env.TURNSTILE_SECRET_KEY = "";
    assert.equal((await post()).status, 503);
  } finally {
    process.env.TURNSTILE_SECRET_KEY = secret;
  }
  assert.deepEqual([checks, inbox.length, notifications], [4, 0, 0]);
});

test("only verified messages are saved, with one notification and no stored token", async () => {
  assert.equal((await post()).status, 200);
  assert.equal(inbox[0].message, fixture.message);
  assert.equal("turnstileToken" in inbox[0], false);
  const duplicate = await post({ phone: "(202) 555 0142", message: " I NEED a  website for a bakery. " });
  assert.equal(duplicate.status, 429);
  assert.ok(Number(duplicate.headers.get("retry-after")) > 0);
  assert.deepEqual([inbox.length, notifications], [1, 1]);
  assert.equal((await post({ type: "feedback", message: "Another message" })).status, 200);
  assert.equal((await post({ message: "Third message" })).status, 200);
  assert.equal((await post({ message: "Fourth message" })).status, 429);
  assert.equal((await post({ phone: "2025550143" })).status, 200);
  inbox.forEach(entry => { entry.createdAt = new Date(Date.now() - 901_000).toISOString(); });
  assert.equal((await post()).status, 200);
  assert.deepEqual([inbox.length, notifications], [5, 5]);
});

test("a concurrent duplicate cannot overwrite the winning submission or trigger a second email", async () => {
  conflict = true;
  assert.equal((await post()).status, 429);
  assert.equal(inbox[0].id, "another-request");
  assert.equal(notifications, 0);
});

test("failed writes never send; a notification outage does not discard the saved message", async () => {
  storeOffline = true;
  assert.equal((await post()).status, 503);
  assert.equal(notifications, 0);
  storeOffline = false;
  mailOffline = true;
  assert.equal((await post()).status, 200);
  assert.deepEqual([inbox.length, notifications], [1, 1]);
});
