import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Keep the company link useful during DNS verification and temporary outages.
// Regenerate the route in the background, without a probe in each visitor's browser.
export const revalidate = 300;
const product = "https://dd.wowmindz.com/";
const release = "5.7.0-preview.4";

async function hasDownloadPage(): Promise<boolean> {
  try {
    const answer = await fetch(product, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(1800),
      next: { revalidate: 300 },
    });
    return answer.status === 200
      && answer.headers.get("x-wowmindz-product") === "donna-desk"
      && answer.headers.get("x-wowmindz-release") === release
      && answer.headers.get("content-type")?.split(";")[0] === "text/html";
  } catch {
    return false;
  }
}

export async function GET() {
  if (await hasDownloadPage()) {
    return new Response(null, { status: 307, headers: { Location: product } });
  }

  const page = await readFile(join(process.cwd(), "content", "donna-desk.html"), "utf8");
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-WowMindz-Product": "donna-desk",
      "X-WowMindz-Release": release,
      "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  });
}
