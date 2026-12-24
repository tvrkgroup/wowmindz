import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The product page and its public download links ship with the company site.
export const dynamic = "force-static";
const release = "5.8.0-preview.5";

export async function GET() {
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
