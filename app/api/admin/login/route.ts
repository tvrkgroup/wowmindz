import { isIP } from "node:net";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import {
  beginGoogleLogin, googleAdminAccount, googleLoginNonce, isAdminOrigin, issueVerifiedSession,
} from "@/lib/admin-auth";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

async function verifyGoogleToken(token: string, account: { clientId: string; email: string }, nonce: string) {
  try {
    const { payload } = await jwtVerify(token, googleKeys, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: account.clientId,
      requiredClaims: ["sub", "exp", "iat"],
      maxTokenAge: "5m",
      clockTolerance: 5,
    });
    return payload.aud === account.clientId && (!("azp" in payload) || payload.azp === account.clientId)
      && typeof payload.sub === "string" && !!payload.sub
      && payload.nonce === nonce && payload.email_verified === true
      && typeof payload.email === "string" && payload.email.toLowerCase() === account.email;
  } catch (error) {
    if (error instanceof errors.JWTClaimValidationFailed || error instanceof errors.JWTExpired ||
        error instanceof errors.JWTInvalid || error instanceof errors.JWSInvalid ||
        error instanceof errors.JWSSignatureVerificationFailed || error instanceof errors.JOSEAlgNotAllowed ||
        error instanceof errors.JWKSNoMatchingKey) return false;
    throw error;
  }
}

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
  const account = googleAdminAccount();
  if (!account) return failure(503, "Sign-in is unavailable. Contact the site owner.");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "Use the sign-in form.");
  }
  if (Number(request.headers.get("content-length")) > 65536) return failure(413, "Invalid request.");

  const body = await request.json().catch(() => null);
  const key = clientKey(request);
  const now = Date.now();
  const bucket = attempts.get(key);
  if (bucket && bucket.expires > now && bucket.attempts >= MAX_ATTEMPTS) {
    return failure(429, "Too many attempts. Try again later.", {
      "Retry-After": String(Math.ceil((bucket.expires - now) / 1000)),
    });
  }

  if (body?.action === "start") {
    return NextResponse.json(await beginGoogleLogin(), { headers: { "Cache-Control": "no-store" } });
  }
  if (typeof body?.credential !== "string" || !body.credential || body.credential.length > 16384) {
    return failure(400, "Use Sign in with Google.");
  }
  const nonce = await googleLoginNonce();
  if (!nonce) return failure(401, "Sign-in expired. Reload this page and try again.");

  try {
    if (!await verifyGoogleToken(body.credential, account, nonce)) {
      if (bucket && bucket.expires > now) {
        bucket.attempts++;
      } else {
        if (attempts.size >= MAX_BUCKETS) {
          for (const [id, entry] of attempts) if (entry.expires <= now) attempts.delete(id);
          if (attempts.size >= MAX_BUCKETS) attempts.delete(attempts.keys().next().value!);
        }
        attempts.set(key, { attempts: 1, expires: now + WINDOW_MS });
      }
      return failure(401, "Sign-in failed. Use the authorized Google account or reload to try again.");
    }

    await issueVerifiedSession();
    attempts.delete(key);
    return NextResponse.json({ ok: true });
  } catch {
    console.error("[admin] Google sign-in verification unavailable.");
    return failure(503, "Cannot verify Google sign-in right now. Please try again later.");
  }
}
