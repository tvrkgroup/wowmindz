import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import ts from "typescript";

// Unit test the route with controlled DNS, TLS and response outcomes, without network access.
const source = await readFile(new URL("../app/donna-desk/route.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
});
const { GET } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
const origin = "https://dd.wowmindz.com/";
const productHeader = { "content-type": "text/html; charset=utf-8", "x-wowmindz-product": "donna-desk", "x-wowmindz-release": "5.7.0-preview.4" };
const release = "https://github.com/tvrkgroup/wowmindz/releases/download/donna-desk-v5.7.0-preview.4/";

test("the WowMindz download link accepts only a live Donna Desk page", async t => {
  const check = t.mock.method(globalThis, "fetch", async () => new Response(null, { headers: productHeader }));
  const result = await GET();
  assert.equal(result.status, 307);
  assert.equal(result.headers.get("location"), origin);
  const [url, options] = check.mock.calls[0].arguments;
  assert.equal(url, origin);
  assert.equal(options.method, "HEAD");
  assert.equal(options.redirect, "manual");
  assert.ok(options.signal instanceof AbortSignal);
});

test("failures, redirects and unrecognised sites keep the real installer links on WowMindz", async t => {
  const cases = [
    () => { throw new Error("No certificate yet"); },
    () => new Response(null, { status: 404, headers: productHeader }),
    () => new Response(null, { status: 302, headers: { ...productHeader, location: origin } }),
    () => new Response(null, { headers: { "content-type": "text/html" } }),
    () => new Response(null, { headers: { ...productHeader, "content-type": "text/plain" } }),
    () => new Response(null, { headers: { ...productHeader, "x-wowmindz-release": "5.6.0-preview.3" } }),
  ];
  let index = 0;
  t.mock.method(globalThis, "fetch", async () => cases[index++]());
  for (const _ of cases) {
    const result = await GET();
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("location"), null);
    assert.match(result.headers.get("content-type"), /^text\/html/);
    const page = await result.text();
    assert.ok(page.includes('rel="canonical" href="https://www.wowmindz.com/donna-desk"'));
    assert.equal(result.headers.get("x-wowmindz-release"), "5.7.0-preview.4");
    assert.ok(page.includes("5.7.0 PREVIEW 4"));
    assert.ok(page.includes('id="personalName"') && page.includes('maxlength="12"'));
    assert.ok(page.includes("Restore and quit") && page.includes("Restore Windows"));
    assert.ok(page.includes("not notarized") && page.includes("unsigned"));
    assert.ok(page.includes('data-template="impact" aria-pressed="true"'));
    assert.ok(page.includes('data-template="original" aria-pressed="false"'));
    assert.ok(page.includes('aria-label="Transition template"'));
    assert.ok(page.includes("Quit any running copy"));
    assert.ok(!page.includes("5.5.0-preview.2"));
    const files = Array.from(page.matchAll(/href="([^"]+)" download="([^"]+)"/g));
    assert.equal(files.length, 15);
    assert.equal(new Set(files.map(x => x[2])).size, 12);
    assert.equal(files.filter(match => match[2].endsWith("-Mac-arm64.dmg")).length, 2);
    for (const [, href, name] of files) assert.equal(href, release + name);
    for (const arch of ["x64", "arm64"]) {
      assert.equal(files.filter(match => match[2].endsWith(arch + "-Setup.exe")).length, 2);
      assert.equal(files.filter(match => match[2].endsWith(arch + "-Portable.zip")).length, 1);
    }
    const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
    const digest = createHash("sha256").update(script).digest("base64");
    assert.ok(page.includes("script-src 'sha256-" + digest + "'"));
  }
  assert.equal(index, cases.length);
});
