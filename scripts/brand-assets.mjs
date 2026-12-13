// Static Next.js metadata images, rendered from the same logo as the site header.
// Run node scripts/brand-assets.mjs from the project root after changing the mark.
import { readFile, writeFile } from "node:fs/promises";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const folder = "public/assets/branding/";
const mark = "data:image/svg+xml;base64," + (await readFile(folder + "logo.svg")).toString("base64");
const logo = (width) => h("img", { src: mark, width, height: Math.round(width * 98 / 114) });
const box = (style, ...children) => h("div", { style: { display: "flex", ...style } }, ...children);
const center = { alignItems: "center", justifyContent: "center" };
const tile = { ...center, background: "white" };
async function render(file, width, height, node) {
  const image = new ImageResponse(node, { width, height });
  await writeFile(folder + file + ".png", new Uint8Array(await image.arrayBuffer()));
}

for (const size of [96, 180, 512]) {
  await render("mark-" + size, size, size, box({ ...tile, width: size, height: size }, logo(Math.round(size * 0.78))));
}

const preview = box({
  width: 1200, height: 630, padding: "66px 78px", flexDirection: "column",
  color: "#f8fbff", backgroundColor: "#070f1e",
  backgroundImage: "radial-gradient(ellipse at 94% 1%, #194674 0%, #0a1930 51%, #060e1b 100%)",
},
  box({ alignItems: "center" },
    box({ ...tile, width: 96, height: 96, borderRadius: 24 }, logo(70)),
    box({ color: "#9acdfd", fontSize: 28, marginLeft: 26 }, "Software company"),
  ),
  box({ fontSize: 88, fontWeight: 700, letterSpacing: -4, marginTop: 54 }, "WowMindz Technologies"),
  box({ fontSize: 40, color: "#cee3f9", letterSpacing: -1, marginTop: 9 }, "Websites, apps and workflow automation"),
  box({ marginTop: "auto", paddingTop: 27, borderTop: "2px solid #39536e", justifyContent: "space-between", fontSize: 28 },
    box({ color: "#a5bad2" }, "Coimbatore, India"),
    box({ color: "#a8d7ff" }, "wowmindz.com"),
  ),
);
await render("company", 1200, 630, preview);
