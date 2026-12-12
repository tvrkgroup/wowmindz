import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { adminLoginConfigured, checkAdminPassword, isAdminOrigin, issueVerifiedSession } from "@/lib/admin-auth";
import { beginPasskey, completePasskey, passkeyOrigin } from "@/lib/admin-passkey";

const MAX_ATTEMPTS = 6;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_BUCKETS = 4096;
type Bucket = { attempts: number; expires: number };
const attempts = new Map<string, Bucket>();

function clientKey(request: Request) {
  // Only trust the edge-provided address when hosted behind Vercel.
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") : null;
  return ip && isIP(ip) ? ip : "local";
}

function failure(status: number, message: string, headers?: HeadersInit) {
  return NextResponse.json({ ok: false, message }, { status, headers });
}

export async function POST(request: Request) {
  if (!isAdminOrigin(request)) return failure(403, "Sign in from the admin page.");
  const origin = passkeyOrigin(request);
  if (!origin) return failure(403, "Sign in at www.wowmindz.com/admin.");
  if (!adminLoginConfigured()) return failure(503, "Sign-in is unavailable. Contact the site owner.");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "Use the sign-in form.");
  }
  if (Number(request.headers.get("content-length")) > 65536) return failure(413, "Invalid request.");

  const body = await request.json().catch(() => null);
  const verifying = body?.credential !== undefined;
  if (!verifying && (typeof body?.username !== "string" || !body.username.trim() || body.username.length > 128 ||
      typeof body.password !== "string" || !body.password || body.password.length > 512)) {
    return failure(400, "Enter a valid username and password.");
  }

  const key = clientKey(request);
  const now = Date.now();
  const bucket = attempts.get(key);
  if (bucket && bucket.expires > now && bucket.attempts >= MAX_ATTEMPTS) {
    return failure(429, "Too many attempts. Try again later.", {
      "Retry-After": String(Math.ceil((bucket.expires - now) / 1000)),
    });
  }

  try {
    if (verifying) {
      if (!await completePasskey(origin, body.credential)) {
        return failure(401, "Passkey verification expired or failed. Please start again.");
      }
      await issueVerifiedSession();
      attempts.delete(key);
      return NextResponse.json({ ok: true });
    }

    const username = checkAdminPassword(body.username, body.password);
    if (!username) {
      if (bucket && bucket.expires > now) {
        bucket.attempts++;
      } else {
        if (attempts.size >= MAX_BUCKETS) {
          for (const [id, entry] of attempts) if (entry.expires <= now) attempts.delete(id);
          if (attempts.size >= MAX_BUCKETS) attempts.delete(attempts.keys().next().value!);
        }
        attempts.set(key, { attempts: 1, expires: now + WINDOW_MS });
      }
      return failure(401, "Invalid username or password.");
    }

    const step = await beginPasskey(origin, username);
    if (!step) return failure(409, "Another sign-in started. Please try again.");
    return NextResponse.json({ ok: true, step });
  } catch {
    console.error("[admin] Unable to complete the passkey operation.");
    return failure(503, "Device verification is unavailable. Please try again later.");
  }
}
