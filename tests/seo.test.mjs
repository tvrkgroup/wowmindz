import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";
import html from "next/dist/compiled/node-html-parser/index.js";

// Run after next build. Read production HTML over loopback, without remote storage.
const host = "www.wowmindz.com";
const origin = "https://" + host;
const brand = "WowMindz Technologies";
const fetchLocal = globalThis.fetch;
let app, server, base, home;

before(async () => {
  app = next({ dev: false });
  await app.prepare();
  process.env.VERCEL = "1";
  globalThis.fetch = async () => { throw new Error("Unexpected external request"); };
  const handle = app.getRequestHandler();
  server = createServer((req, res) => {
    req.headers.host = host;
    return handle(req, res);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  home = await page("/");
});

after(async () => {
  globalThis.fetch = fetchLocal;
  server?.close();
  await app?.close();
});

async function read(path, type) {
  const response = await fetchLocal(base + path, { redirect: "manual" });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get("content-type") || "", type, path);
  assert.doesNotMatch(response.headers.get("x-robots-tag") || "", /\b(noindex|none)\b/i, path);
  return response.text();
}

async function page(path) {
  const doc = html.parse(await read(path, /^text\/html\b/i));
  const canonical = doc.querySelectorAll('link[rel="canonical"]');
  assert.equal(canonical.length, 1, path + " must have exactly one canonical");
  assert.equal(new URL(canonical[0].getAttribute("href")).href, origin + path, path);
  for (const tag of doc.querySelectorAll("meta[name]")) {
    if (/^(robots|googlebot)$/i.test(tag.getAttribute("name"))) {
      assert.doesNotMatch(tag.getAttribute("content") || "", /\b(noindex|none)\b/i, path);
    }
  }
  const titles = doc.querySelectorAll("head title");
  assert.equal(titles.length, 1, path + " must have exactly one title");
  const title = titles[0].text.trim();
  assert.ok(title, path + " has an empty title");
  return { doc, title };
}

test("homepage leads with the full brand and identifies the organisation and website", () => {
  assert.ok(home.title.startsWith(brand), home.title);
  const entities = home.doc.querySelectorAll('script[type="application/ld+json"]').flatMap(script => {
    const json = JSON.parse(script.rawText);
    return [json].flat().flatMap(node => {
      const graph = node["@graph"] || [node];
      return graph.map(entity => ({ "@context": node["@context"], ...entity }));
    });
  });
  for (const type of ["Organization", "WebSite"]) {
    const matches = entities.filter(node => [node["@type"]].flat().includes(type));
    assert.equal(matches.length, 1, "Expected one " + type);
    assert.match(matches[0]["@context"], /^https?:\/\/schema\.org\/?$/);
    assert.equal(matches[0].name, brand);
    assert.equal(new URL(matches[0].url).href, origin + "/");
  }
});

test("robots permits public crawling and points to the canonical sitemap", async () => {
  const robots = await read("/robots.txt", /^text\/plain\b/i);
  assert.match(robots, /^User-agent:\s*\*\s*$/im);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im);
  const sitemaps = [...robots.matchAll(/^Sitemap:\s*(\S+)/gim)].map(match => match[1]);
  assert.deepEqual(sitemaps, [origin + "/sitemap.xml"]);
});

test("sitemap contains unique public pages that are indexable and self-canonical", async () => {
  const xml = await read("/sitemap.xml", /^(application|text)\/xml\b/i);
  const entries = html.parse(xml).querySelectorAll("urlset > url");
  const paths = new Set();
  for (const entry of entries) {
    const locations = entry.querySelectorAll("loc");
    assert.equal(locations.length, 1);
    const url = new URL(locations[0].text.trim());
    assert.equal(url.href, origin + url.pathname, url.href);
    assert.doesNotMatch(url.pathname, /^\/(admin|api)(\/|$)/i);
    assert.ok(!paths.has(url.pathname), "Duplicate sitemap URL " + url.href);
    paths.add(url.pathname);
  }
  for (const path of ["/", "/about", "/services", "/lexament"]) {
    assert.ok(paths.has(path), "Missing public page " + path);
  }
  paths.delete("/");
  for (const path of paths) {
    const { title } = await page(path);
    assert.notEqual(title, home.title, path + " repeats the homepage title");
  }
});

test("company card and homepage share one identity and link the same official profiles", async () => {
  const { doc } = await page("/about");
  const graph = (d) => JSON.parse(d.querySelector('script[type="application/ld+json"]').rawText)["@graph"];
  const studio = (d) => graph(d).find(n => n["@id"] === origin + "/#organization");
  const company = studio(doc);
  assert.deepEqual(company, studio(home.doc));
  assert.ok(company["@type"].includes("OnlineBusiness"));
  assert.equal(graph(doc).find(n => n["@type"] === "AboutPage").mainEntity["@id"], company["@id"]);
  const card = doc.querySelector("#company");
  assert.ok(card.text.includes(brand));
  assert.ok(card.text.includes(company.founder.name));
  assert.ok(card.text.includes(company.foundingDate));
  const urls = card.querySelectorAll("a").map(a => a.getAttribute("href"));
  assert.ok(urls.includes(company.founder.url));
  for (const url of company.sameAs) assert.ok(urls.includes(url), url);
  assert.ok(home.doc.querySelector('a[href="/about#company"]'));
});

test("logo, site icons and company share image have the advertised PNG dimensions", async () => {
  const head = home.doc;
  const assets = [
    [head.querySelector('link[rel="icon"]').getAttribute("href"), 96, 96],
    [head.querySelector('link[rel="apple-touch-icon"]').getAttribute("href"), 180, 180],
    [JSON.parse(head.querySelector('script[type="application/ld+json"]').rawText)["@graph"][0].logo, 512, 512],
    [head.querySelector('meta[property="og:image"]').getAttribute("content"), 1200, 630],
  ];
  for (const [url, width, height] of assets) {
    const result = await fetchLocal(base + new URL(url, origin).pathname);
    assert.equal(result.status, 200, url);
    assert.equal(result.headers.get("content-type"), "image/png");
    const png = Buffer.from(await result.arrayBuffer());
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height], url);
  }
});

test("CampusLexa links schools and colleges to the ERP, setup guide and inquiry form", async () => {
  const path = "/campuslexa";
  const { doc, title } = await page(path);
  assert.match(title, /CampusLexa.*School.*College ERP/);
  assert.equal(doc.querySelector("main h1").text, "CampusLexa");
  assert.ok(home.doc.querySelector('main a[href="/campuslexa"]'));
  assert.ok(home.doc.querySelector('footer a[href="/campuslexa"]'));
  assert.ok((await page("/services")).doc.querySelector('main a[href="/campuslexa"]'));
  assert.ok(doc.querySelector('a[href="https://lms.wowmindz.com/edlexa/campuslexa"]'));
  assert.ok(doc.querySelector('a[href="https://lms.wowmindz.com/help#campus-access"]'));
  assert.ok(doc.querySelector('a[href="/contact?product=campuslexa"]'));
  assert.match(doc.querySelector("main").text, /photos.*PDF/);
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
  assert.ok(scripts.map(s => JSON.parse(s.rawText)).some(s => s["@type"] === "WebApplication" && s.url === origin + path));
  const xml = await read("/sitemap.xml", /xml/);
  assert.ok(xml.includes("<loc>" + origin + path + "</loc>"));
});

test("LexaMent is discoverable and each product has a distinct destination", async () => {
  const { doc } = await page("/lexament");
  const services = await page("/services");
  for (const source of [home.doc, services.doc]) {
    assert.ok(source.querySelector('main a[href="/lexament"]'));
  }
  assert.ok(home.doc.querySelector('footer a[href="/lexament"]'));
  const links = doc.querySelectorAll('main a[href^="https://lms.wowmindz.com/"]').map(a => a.getAttribute("href"));
  assert.equal(links.length, new Set(links).size);
  for (const path of ["edlexa", "medlexa", "bldlexa", "staylexa", "dinelexa"]) {
    assert.ok(doc.querySelector("article#" + path));
    assert.ok(doc.querySelector('a[href="#' + path + '"]'));
    assert.ok(links.includes("https://lms.wowmindz.com/" + path));
  }
  for (const path of ["edlexa/campuslexa", "courselexa", "quizlexa", "edlexa/tiklexa", "hrlexa", "collections"]) {
    assert.ok(links.includes("https://lms.wowmindz.com/" + path), path);
  }
  assert.ok(doc.querySelector('main a[href="/contact?product=lexament"]'));
});
