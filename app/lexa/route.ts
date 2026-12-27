import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Keep this independent of the desktop installers and of any external release server.
export const dynamic = "force-static";

export async function GET() {
  const page = await readFile(join(process.cwd(), "content", "lexa.html"), "utf8");
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-WowMindz-Product": "lexa",
      "X-WowMindz-Release": "1.0.0-private",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  });
}
