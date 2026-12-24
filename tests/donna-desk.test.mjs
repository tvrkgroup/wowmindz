import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import ts from "typescript";

// Serve the product from this build, even with all network requests blocked.
const source = await readFile(new URL("../app/donna-desk/route.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
});
const { GET } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
const release = "https://github.com/tvrkgroup/wowmindz/releases/download/donna-desk-v5.8.0-preview.5/";

test("Donna Desk loads directly on WowMindz with both editions and all installer links", async t => {
  const network = t.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected remote request"); });
  const result = await GET();
  assert.equal(network.mock.callCount(), 0);
  assert.equal(result.headers.get("x-wowmindz-product"), "donna-desk");
  assert.equal(result.headers.get("x-frame-options"), "DENY");
  assert.match(result.headers.get("permissions-policy"), /microphone=\(\)/);
  assert.match(result.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("location"), null);
  assert.match(result.headers.get("content-type"), /^text\/html/);
  const page = await result.text();
  assert.ok(page.includes('rel="canonical" href="https://www.wowmindz.com/donna-desk"'));
  assert.equal(result.headers.get("x-wowmindz-release"), "5.8.0-preview.5");
  assert.ok(page.includes("5.8.0 PREVIEW 5"));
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
  assert.ok(!page.includes("dd." + "wowmindz.com"));
  assert.ok(!page.includes("5.7.0-preview.4"));
  assert.equal((page.match(/data-try="/g) || []).length, 3);
  assert.equal((page.match(/data-side="/g) || []).length, 6);
  for (const term of ["DONNA VOICE", "Whisper Base", "Qwen3.5", "99 speech languages", "offline"]) {
    assert.ok(page.includes(term), term);
  }
});
