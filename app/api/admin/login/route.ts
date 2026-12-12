import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { adminLoginConfigured, isAdminOrigin, signInAdmin } from "@/lib/admin-auth";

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
  if (!adminLoginConfigured()) return failure(503, "Sign-in is unavailable. Contact the site owner.");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "Use the sign-in form.");
  }
  if (Number(request.headers.get("content-length")) > 8192) return failure(413, "Invalid request.");

  const body = await request.json().catch(() => null);
  if (typeof body?.username !== "string" || !body.username.trim() || body.username.length > 128 ||
      typeof body.password !== "string" || !body.password || body.password.length > 512) {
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
    if (!(await signInAdmin(body.username, body.password))) {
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

    attempts.delete(key);
    return NextResponse.json({ ok: true });
  } catch {
    return failure(500, "Unable to sign in. Please try again.");
  }
}
